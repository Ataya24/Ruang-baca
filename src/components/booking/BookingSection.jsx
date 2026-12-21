import Section from '../layout/Section';
import BookingForm from './BookingForm';
import DueDateCalculator from './DueDateCalculator';

export default function BookingSection() {
  return (
    <Section id="booking" tone="paper" ariaLabelledby="booking-heading">
      <div className="max-w-2xl">
        <h2
          id="booking-heading"
          className="font-heading text-[clamp(1.75rem,3vw,2.25rem)] leading-tight font-normal tracking-tight text-ink"
        >
          Booking Ruang Diskusi
        </h2>
        <p className="mt-2 text-base leading-relaxed text-muted">
          Cek ketersediaan slot 2 jam untuk kelompok 4 sampai 8 orang, lalu kirim permintaan booking langsung ke panel admin untuk diverifikasi.
        </p>
      </div>

      <div className="mt-8 grid items-stretch gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <BookingForm />
        </div>
        <div className="lg:col-span-5">
          <DueDateCalculator />
        </div>
      </div>
    </Section>
  );
}
