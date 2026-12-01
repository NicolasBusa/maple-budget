import { chromium } from "playwright";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

// This suite exercises a fresh demonstration on the supplied build.
const browser = await chromium.launch();
let preview;
try {
  let base = process.env.MAPLE_TEST_URL;
  if (!base) {
    preview = spawn(process.execPath, [
      "node_modules/vite/bin/vite.js",
      "preview",
      "--host",
      "127.0.0.1",
      "--port",
      "5186",
      "--strictPort",
    ]);
    await new Promise((resolve, reject) => {
      preview.once("error", reject);
      preview.once("exit", (code) => reject(Error("Vite preview: " + code)));
      preview.stdout.on("data", (chunk) => {
        if (String(chunk).includes("Local:")) resolve();
      });
    });
    base = "http://127.0.0.1:5186";
  }
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => d.accept());
  const button = (name) => page.getByRole("button", { name, exact: true });
  const field = (name) => page.getByLabel(name, { exact: true });
  const stored = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("maple-v1-demo")).data);
  await page.clock.setFixedTime(new Date("2027-01-15T16:00:00Z"));
  await page.goto(base);
  await button("Criar conta gratuita").click();
  await button("Criar minha conta").waitFor();
  await button("Esqueci minha senha").click();
  await button("Enviar instruções").waitFor();
  await button("Voltar para entrar").click();
  await button("Explorar demonstração").click();
  await page.getByText("Mês 2", { exact: false }).first().waitFor();
  await button("Ajustes").click();
  await field("Orçamento total · CAD").fill("6,328");
  await button("Salvar ajustes").click();
  assert.equal((await stored()).trip.budget, 632800);
  await button("Gastos").click();
  await button("Próximo mês").click();
  await button("Novo gasto").click();
  assert.equal(await field("Data").inputValue(), "2027-02-07");
  await field("Valor em dólar canadense").fill("10,25");
  await field("Descrição").fill("Cinema");
  await field("Categoria").selectOption("category-2");
  await button("Salvar gasto").click();
  await button("Mês anterior").click();
  await button("Despesas recorrentes").click();
  await field("Descrição").fill("Plano celular");
  await field("Categoria").selectOption("category-4");
  await field("Valor mensal · CAD").fill("40");
  await button("Adicionar recorrência").click();
  await button("Fechar").click();
  await button("Resumo").click();
  await button("Registrar pagamento").last().click();
  await button("Salvar gasto").click();
  assert.equal(
    (await stored()).expenses.filter((e) => e.recurringId).length,
    1,
  );
  assert.equal(await button("Registrar pagamento").count(), 1);
  await button("Gastos").click();
  await field("Buscar gasto").fill("Cinema");
  await page.getByText("0 gastos no filtro").waitFor();
  await button("Próximo mês").click();
  await page.getByText("1 gasto no filtro").waitFor();
  await page.getByRole("button", { name: /Cinema .*10,25/ }).click();
  await field("Valor em dólar canadense").fill("12");
  await button("Salvar gasto").click();
  await page.evaluate(() => {
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (blob) => {
      window.mapleTestBlob = blob;
      return orig(blob);
    };
  });
  await button("Exportar CSV").click();
  const csv = await page.evaluate(() => window.mapleTestBlob.text());
  assert.ok(csv.includes('"Cinema";"Passeios";"12.00"'));
  await page.getByRole("button", { name: /Cinema .*12,00/ }).click();
  await button("Excluir gasto").click();
  assert.equal((await stored()).expenses.length, 1);
  await button("Despesas recorrentes").click();
  await button("Remover Plano celular").click();
  await button("Fechar").click();
  assert.equal((await stored()).expenses.length, 1);
  assert.equal((await stored()).recurring.length, 0);
  await button("Plano").click();
  await page.getByRole("button", { name: /^Academia/ }).click();
  await field("Limite do mês 3 · CAD").fill("95");
  await button("Salvar limites").click();
  assert.equal((await stored()).categories[1].limits[2], 9500);
  await button("Câmbio").click();
  await field("Cotação manual BRL por CAD").fill("4,50");
  await button("Usar taxa").click();
  await field("Gorjeta (%)").fill("-5");
  assert.equal(await button("Registrar esta compra").isDisabled(), true);
  await page.reload();
  await button("Explorar demonstração").click();
  await page.getByText(/4.5000 BRL · taxa manual/).waitFor();
  await button("Registrar esta compra").click();
  assert.equal(await field("Valor em dólar canadense").inputValue(), "100.00");
  await button("Fechar").click();
  await button("Resumo").click();
  const original = await stored();
  await page.clock.setFixedTime(new Date("2026-12-01T15:00:00Z"));
  await button("Criar atalho").click();
  await field("Nome do gasto").fill("Café do curso");
  await field("Valor em CAD").fill("4,75");
  await field("Categoria").selectOption("category-0");
  await button("Salvar atalho").click();
  const coffee = () =>
    page
      .getByRole("region", { name: "Gastos rápidos" })
      .getByRole("button", { name: /^Café do curso/ });
  await coffee().click();
  assert.equal((await stored()).expenses.length, original.expenses.length);
  await page.clock.setFixedTime(new Date("2027-01-07T04:59:00Z"));
  await page.context().setOffline(true);
  await coffee().click();
  const first = (await stored()).expenses.at(-1);
  assert.equal(first.date, "2027-01-06");
  assert.equal(first.amount, 475);
  assert.equal(first.categoryId, "category-0");
  const centsLeft =
    original.trip.budget -
    original.expenses.reduce((sum, e) => sum + e.amount, 475);
  assert.equal(
    await page.locator(".hero-amount").innerText(),
    new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "CAD",
    }).format(centsLeft / 100),
  );
  await page.clock.setFixedTime(new Date("2027-01-07T05:01:00Z"));
  await coffee().click();
  assert.equal((await stored()).expenses.at(-1).date, "2027-01-07");
  await page.getByText("Mês 2", { exact: false }).first().waitFor();
  await button("Desfazer").click();
  assert.deepEqual((await stored()).expenses, [...original.expenses, first]);
  await page.context().setOffline(false);
  await button("Editar atalho Café do curso").click();
  await field("Valor em CAD").fill("5");
  await button("Salvar atalho").click();
  await page.reload();
  await button("Explorar demonstração").click();
  await button("Gastos").click();
  await coffee().click();
  assert.equal((await stored()).expenses.at(-1).amount, 500);
  const exported = await stored();
  await button("Editar atalho Café do curso").click();
  await button("Excluir atalho").click();
  assert.equal((await stored()).shortcuts.length, 0);
  assert.equal((await stored()).expenses.length, original.expenses.length + 2);
  async function restore(backup) {
    await button("Ajustes").click();
    await page.locator("dialog input[type=file]").setInputFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(backup)),
    });
    await page.getByRole("dialog").waitFor({ state: "detached" });
  }
  await restore(exported);
  await coffee().waitFor();
  const { shortcuts, ...legacy } = original;
  await restore(legacy);
  assert.equal(await coffee().count(), 0);
  console.log(
    "PASS quick expense creation, Toronto midnight, offline taps, undo, edit, persistence and removal",
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS month, budget formats, recurrence payment and removal, filters, CSV, expense edit/delete, category limit, exchange persistence and purchase",
  );
} finally {
  preview?.kill();
  await browser.close();
}
