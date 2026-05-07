const fs = require("fs");
const path = require("path");

const baseSchema = `
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
}
`;

const modelsDir = path.join(__dirname, "../src/prisma/models");
const output = path.join(__dirname, "../src/prisma/schema.prisma");

const files = fs.readdirSync(modelsDir);

let models = "";

files.forEach((file) => {
  const content = fs.readFileSync(path.join(modelsDir, file), "utf-8");
  models += content + "\n";
});

fs.writeFileSync(output, baseSchema + models);

console.log("Schema generated!");
