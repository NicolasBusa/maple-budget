import React, { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { addMonths, cad, moneyInput, shortDate, today } from "./finance.mjs";
import { Button, CategoryIcon, Field, Modal } from "./ui";

export function QuickExpenses({ data, change, onRecord }) {
  const [editor, setEditor] = useState(null);
  const [message, setMessage] = useState("");
  const [lastId, setLastId] = useState(null);
  const shortcuts = data.shortcuts ?? [];

  function record(shortcut) {
    const day = today();
    try {
      const id = crypto.randomUUID();
      change((s) => {
        if (day < s.trip.start)
          throw Error(
            "Você já pode criar atalhos. Os lançamentos começam em " +
              shortDate(s.trip.start) +
              ".",
          );
        if (day >= addMonths(s.trip.start, 3))
          throw Error(
            "A viagem terminou. Para registrar uma compra anterior, use Novo gasto e escolha a data.",
          );
        const item = s.shortcuts?.find((v) => v.id === shortcut.id);
        if (!item) throw Error("Esse atalho foi removido.");
        return {
          ...s,
          expenses: [
            ...s.expenses,
            {
              id,
              date: day,
              description: item.name,
              amount: item.amount,
              categoryId: item.categoryId,
            },
          ],
        };
      });
      setLastId(id);
      setMessage(
        shortcut.name +
          " · " +
          cad(shortcut.amount) +
          " registrado em " +
          shortDate(day) +
          ".",
      );
      onRecord(day);
    } catch (e) {
      setMessage(e.message);
      setLastId(null);
    }
  }
  function undo() {
    try {
      change((s) => ({
        ...s,
        expenses: s.expenses.filter((e) => e.id !== lastId),
      }));
      setLastId(null);
      setMessage("Lançamento desfeito.");
    } catch (e) {
      setMessage(e.message);
    }
  }
  return (
    <section className="panel quick-expenses" aria-label="Gastos rápidos">
      <div className="section-heading">
        <h2>Gastos rápidos</h2>
        <button className="text-link" onClick={() => setEditor({})}>
          <Plus size={16} /> Criar atalho
        </button>
      </div>
      {shortcuts.length === 0 ? (
        <p className="small muted">
          Salve uma compra frequente para registrá-la com um toque.
        </p>
      ) : (
        <div className="quick-grid">
          {shortcuts.map((s) => {
            const category = data.categories.find((c) => c.id === s.categoryId);
            return (
              <div className="quick-item" key={s.id}>
                <button className="quick-record" onClick={() => record(s)}>
                  <CategoryIcon category={category} />
                  <span>
                    <strong>{s.name}</strong>
                    <small>
                      {cad(s.amount)} · {category?.name}
                    </small>
                  </span>
                </button>
                <button
                  className="quick-edit"
                  aria-label={"Editar atalho " + s.name}
                  onClick={() => setEditor(s)}
                >
                  <Pencil size={16} />
                </button>
              </div>
            );
          })}
        </div>
      )}
      {message && (
        <div className="quick-feedback">
          <span role="status">{message}</span>
          {lastId && data.expenses.some((e) => e.id === lastId) && (
            <button className="text-link" onClick={undo}>
              Desfazer
            </button>
          )}
        </div>
      )}
      {editor && (
        <ShortcutEditor
          draft={editor}
          categories={data.categories}
          change={change}
          close={() => setEditor(null)}
          done={(text) => {
            setMessage(text);
            setLastId(null);
            setEditor(null);
          }}
        />
      )}
    </section>
  );
}

function ShortcutEditor({ draft, categories, change, close, done }) {
  const [error, setError] = useState("");
  function save(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    try {
      const item = {
        id: draft.id || crypto.randomUUID(),
        name: fields.get("name").trim(),
        amount: moneyInput(fields.get("amount")),
        categoryId: fields.get("category"),
      };
      if (!item.name || !item.amount)
        throw Error("Informe um nome e um valor maior que zero.");
      change((s) => {
        if (!s.categories.some((c) => c.id === item.categoryId))
          throw Error("Selecione uma categoria disponível.");
        const items = s.shortcuts ?? [];
        if (draft.id && !items.some((v) => v.id === draft.id))
          throw Error("Esse atalho foi removido.");
        return {
          ...s,
          shortcuts: draft.id
            ? items.map((v) => (v.id === draft.id ? item : v))
            : [...items, item],
        };
      });
      done(draft.id ? "Atalho atualizado." : "Atalho criado.");
    } catch (e) {
      setError(e.message);
    }
  }
  function remove() {
    if (
      !confirm(
        "Excluir o atalho " +
          draft.name +
          "? Os gastos registrados serão mantidos.",
      )
    )
      return;
    try {
      change((s) => ({
        ...s,
        shortcuts: (s.shortcuts ?? []).filter((v) => v.id !== draft.id),
      }));
      done("Atalho excluído.");
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <Modal
      title={draft.id ? "Editar gasto rápido" : "Novo gasto rápido"}
      close={close}
    >
      <form onSubmit={save}>
        <Field
          label="Nome do gasto"
          name="name"
          defaultValue={draft.name || ""}
          placeholder="Ex.: Café da manhã"
          maxLength={100}
          required
        />
        <Field
          label="Valor em CAD"
          name="amount"
          defaultValue={
            draft.amount
              ? (draft.amount / 100).toFixed(2).replace(".", ",")
              : ""
          }
          inputMode="decimal"
          placeholder="0,00"
          required
        />
        <Field label="Categoria">
          <select
            name="category"
            defaultValue={draft.categoryId || ""}
            required
          >
            <option value="" disabled>
              Escolha uma categoria
            </option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        <Button>Salvar atalho</Button>
        {draft.id && (
          <Button kind="danger" type="button" onClick={remove}>
            Excluir atalho
          </Button>
        )}
      </form>
    </Modal>
  );
}
