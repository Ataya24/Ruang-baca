import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Button from '../ui/Button';

const FALLBACK_TODOS = [];

export default function ReadingTodoList() {
  const [todos, setTodos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [usingFallback, setUsingFallback] = useState(false);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchTodos() {
      setLoading(true);
      setUsingFallback(false);

      try {
        const response = await fetch('/api/rencana-baca', {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error('Gagal memuat daftar rencana baca.');
        }
        const data = await response.json();
        setTodos(data);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setTodos(FALLBACK_TODOS);
        setUsingFallback(true);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchTodos();

    return () => controller.abort();
  }, []);

  const completedCount = todos.filter((item) => item.done).length;

  async function handleAdd(event) {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) {
      setError('Tuliskan rencana baca atau tugas terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const response = await fetch('/api/rencana-baca', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed }),
      });

      if (!response.ok) {
        throw new Error('Gagal menyimpan rencana baca.');
      }

      const created = await response.json();
      setTodos((prev) => [...prev, created]);
      setInput('');
    } catch {
      setTodos((prev) => [
        ...prev,
        { id: Date.now(), text: trimmed, done: false },
      ]);
      setUsingFallback(true);
      setInput('');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(id) {
    const target = todos.find((item) => item.id === id);
    if (!target) return;
    const nextDone = !target.done;

    setTodos((prev) =>
      prev.map((item) => (item.id === id ? { ...item, done: nextDone } : item))
    );

    try {
      const response = await fetch(`/api/rencana-baca/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ done: nextDone }),
      });
      if (!response.ok) {
        setUsingFallback(true);
      }
    } catch {
      setUsingFallback(true);
    }
  }

  async function handleDelete(id) {
    setTodos((prev) => prev.filter((item) => item.id !== id));

    try {
      const response = await fetch(`/api/rencana-baca/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok && response.status !== 204) {
        setUsingFallback(true);
      }
    } catch {
      setUsingFallback(true);
    }
  }

  return (
    <article className="flex h-full flex-col justify-between border border-line bg-white p-6">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-heading text-xl font-medium tracking-tight text-ink">
              Daftar Rencana Baca
            </h3>
            <p className="mt-1 text-xs text-muted">
              Kelola daftar bacaan dan target belajarmu
            </p>
          </div>
          <span className="border border-sand bg-sand-soft px-2.5 py-0.5 font-mono text-xs font-medium text-ink">
            {completedCount}/{todos.length} selesai
          </span>
        </div>

        <form onSubmit={handleAdd} noValidate className="mt-5">
          <label
            htmlFor="input-todo-baca"
            className="mb-1.5 block text-sm font-medium text-ink"
          >
            Tambah rencana baca
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="input-todo-baca"
              type="text"
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                if (error) setError('');
              }}
              placeholder="Contoh: Ringkas bab 3 Basis Data"
              aria-invalid={error ? 'true' : 'false'}
              aria-describedby={error ? 'err-todo-baca' : undefined}
              className={`h-11 min-w-0 flex-1 rounded-none border-0 border-b bg-paper px-3.5 text-sm text-ink placeholder:text-muted transition-colors ${
                error ? 'border-danger' : 'border-field-border focus:border-brand'
              }`}
            />
            <Button type="submit" variant="primary" size="md" disabled={submitting}>
              <Plus size={16} aria-hidden="true" />
              <span>{submitting ? 'Menyimpan...' : 'Tambah'}</span>
            </Button>
          </div>
          {error && (
            <p id="err-todo-baca" className="mt-1.5 text-xs font-medium text-danger">
              {error}
            </p>
          )}
          {usingFallback && (
            <p className="mt-2 font-mono text-xs text-muted">
              Mode lokal aktif karena server database belum merespons.
            </p>
          )}
        </form>

        {loading ? (
          <p className="mt-5 text-sm text-muted" role="status">
            Memuat daftar rencana baca...
          </p>
        ) : todos.length === 0 ? (
          <div className="mt-5 border border-dashed border-field-border bg-paper p-6 text-center text-sm text-muted">
            Belum ada rencana baca. Tambahkan target belajarmu di kolom di atas.
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-line border border-line">
            {todos.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-2 px-3 py-1.5"
              >
                <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={() => handleToggle(item.id)}
                    className="size-4 shrink-0 border-field-border accent-brand"
                  />
                  <span
                    className={`break-words ${
                      item.done ? 'text-muted line-through' : 'text-ink'
                    }`}
                  >
                    {item.text}
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  aria-label={`Hapus ${item.text}`}
                  className="inline-flex size-11 shrink-0 items-center justify-center text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
