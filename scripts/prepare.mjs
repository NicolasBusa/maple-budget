import fs from "node:fs";
fs.mkdirSync("public/ocr", { recursive: true });
fs.copyFileSync(
  "node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
  "public/ocr/eng.traineddata.gz",
);
fs.copyFileSync(
  "node_modules/tesseract.js/dist/worker.min.js",
  "public/ocr/worker.min.js",
);
for (const name of fs.readdirSync("node_modules/tesseract.js-core"))
  if (name.endsWith(".wasm.js"))
    fs.copyFileSync(
      "node_modules/tesseract.js-core/" + name,
      "public/ocr/" + name,
    );
