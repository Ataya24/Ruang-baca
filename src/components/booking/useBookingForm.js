import { useCallback, useEffect, useMemo, useState } from 'react';
import { getDay, parseISO } from 'date-fns';
import { ROOM_CONFIG } from '../../config/room';
import { initialBookings } from '../../data/bookings';
import { addDaysISO, getJakartaNow, getNextOpenDateISO } from '../../lib/dates';
import { getSlotStatus } from '../../lib/availability';

export function useBookingForm() {
  const [now, setNow] = useState(() => new Date());
  const jakartaNow = useMemo(() => getJakartaNow(now), [now]);
  const todayISO = jakartaNow.dateISO;
  const maxDateISO = useMemo(
    () => addDaysISO(todayISO, ROOM_CONFIG.maxAdvanceDays),
    [todayISO]
  );

  const [bookings, setBookings] = useState(initialBookings);
  const [bookingsFallback, setBookingsFallback] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [name, setName] = useState('');
  const [date, setDate] = useState(() => getNextOpenDateISO(todayISO));
  const [slot, setSlot] = useState('');
  const [people, setPeople] = useState('4');
  const [errors, setErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [isReloading, setIsReloading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Perbarui waktu WIB tiap menit dan saat tab kembali aktif (antisipasi lewat tengah malam)
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const interval = window.setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchBookings() {
      setIsReloading(true);
      setBookingsFallback(false);

      try {
        const response = await fetch('/api/booking', {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error('Gagal memuat jadwal booking.');
        }
        const data = await response.json();
        setBookings(data);
        setNow(new Date());
      } catch (err) {
        if (err.name === 'AbortError') return;
        setBookingsFallback(true);
      } finally {
        if (!controller.signal.aborted) {
          setIsReloading(false);
        }
      }
    }

    fetchBookings();

    return () => controller.abort();
  }, [reloadKey]);

  const slotStates = useMemo(() => {
    return ROOM_CONFIG.slots.map((slotTime) => ({
      slot: slotTime,
      ...getSlotStatus(date, slotTime, bookings, now),
    }));
  }, [date, bookings, now]);

  const isWeekend = useMemo(() => {
    if (!date) return false;
    const weekday = getDay(parseISO(date));
    return !ROOM_CONFIG.openDays.includes(weekday);
  }, [date]);

  const handleDateChange = useCallback(
    (nextDate) => {
      setDate(nextDate);
      setStatusMessage('');
      setSubmitError('');
      setErrors((prev) => ({ ...prev, date: undefined }));

      if (slot) {
        const nextStatus = getSlotStatus(nextDate, slot, bookings, now);
        if (nextStatus.status !== 'tersedia') {
          setSlot('');
        }
      }
    },
    [slot, bookings, now]
  );

  const handleSlotChange = useCallback((nextSlot) => {
    setSlot(nextSlot);
    setStatusMessage('');
    setSubmitError('');
    setErrors((prev) => ({ ...prev, slot: undefined }));
  }, []);

  const reloadSlots = useCallback(() => {
    setReloadKey((prev) => prev + 1);
  }, []);

  const validateAndSubmit = useCallback(async () => {
    const nextErrors = {};
    const trimmedName = name.trim();

    if (trimmedName.length < 3) {
      nextErrors.name = 'Nama wajib diisi (minimal 3 karakter).';
    }

    if (!date) {
      nextErrors.date = 'Tanggal booking wajib dipilih.';
    } else if (date < todayISO) {
      nextErrors.date = 'Tanggal tidak boleh sebelum hari ini.';
    } else if (date > maxDateISO) {
      nextErrors.date = `Maksimal booking ${ROOM_CONFIG.maxAdvanceDays} hari ke depan.`;
    } else if (!ROOM_CONFIG.openDays.includes(getDay(parseISO(date)))) {
      nextErrors.date = 'Ruang Diskusi tutup pada Sabtu dan Minggu. Pilih Senin sampai Jumat.';
    }

    if (!slot) {
      nextErrors.slot = 'Pilih salah satu slot waktu yang tersedia.';
    } else {
      const currentStatus = getSlotStatus(date, slot, bookings, now);
      if (currentStatus.status !== 'tersedia') {
        nextErrors.slot = 'Slot yang dipilih sudah tidak tersedia. Silakan pilih slot lain.';
      }
    }

    const numPeople = Number(people);
    if (
      !Number.isInteger(numPeople) ||
      numPeople < ROOM_CONFIG.minPeople ||
      numPeople > ROOM_CONFIG.maxPeople
    ) {
      nextErrors.people = `Jumlah orang harus antara ${ROOM_CONFIG.minPeople} sampai ${ROOM_CONFIG.maxPeople}.`;
    }

    setErrors(nextErrors);
    setSubmitError('');

    if (Object.keys(nextErrors).length > 0) {
      setStatusMessage('');
      const firstFieldOrder = ['name', 'date', 'slot', 'people'];
      const firstInvalid = firstFieldOrder.find((key) => nextErrors[key]);
      return { ok: false, firstInvalid };
    }

    setIsSubmitting(true);
    setStatusMessage('');

    try {
      const response = await fetch('/api/booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          namaPemesan: trimmedName,
          tanggal: date,
          slot,
          jumlahOrang: numPeople,
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      const payload = contentType.includes('application/json')
        ? await response.json()
        : null;

      if (response.status === 409) {
        setErrors({ slot: 'Slot tersebut baru saja dipesan kelompok lain. Silakan pilih slot lain.' });
        setSlot('');
        setReloadKey((prev) => prev + 1);
        return { ok: false, firstInvalid: 'slot' };
      }

      if (!response.ok || !payload) {
        setSubmitError(
          payload?.message || 'Gagal menyimpan booking ke server. Pastikan API sedang berjalan.'
        );
        return { ok: false, firstInvalid: null };
      }

      setBookings((prev) => [...prev, payload]);
      setName('');
      setSlot('');
      setStatusMessage(
        'Permintaan booking berhasil dikirim dan menunggu persetujuan admin di panel pengurus.'
      );
      return { ok: true, firstInvalid: null };
    } catch {
      setSubmitError('Tidak dapat terhubung ke server booking. Pastikan API sedang berjalan.');
      return { ok: false, firstInvalid: null };
    } finally {
      setIsSubmitting(false);
    }
  }, [name, date, slot, people, todayISO, maxDateISO, bookings, now]);

  return {
    name,
    setName: (val) => {
      setName(val);
      setSubmitError('');
      if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
    },
    date,
    handleDateChange,
    slot,
    handleSlotChange,
    people,
    setPeople: (val) => {
      setPeople(val);
      setSubmitError('');
      if (errors.people) setErrors((prev) => ({ ...prev, people: undefined }));
    },
    errors,
    statusMessage,
    submitError,
    slotStates,
    isWeekend,
    todayISO,
    maxDateISO,
    lastUpdated: jakartaNow.timeLabel,
    isReloading,
    isSubmitting,
    bookingsFallback,
    reloadSlots,
    validateAndSubmit,
  };
}
