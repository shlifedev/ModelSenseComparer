#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { assembleFile, AssemblerError } = require('./assembler');

function parseArgs(argv) {
  const opts = {
    input: null,
    output: null,
    sym: null,
    title: 'HOMEBREW',
    cartType: 0x00,
    ramSize: 0x00,
    romBanks: 0,
    padByte: 0x00,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-o' || a === '--out') opts.output = argv[++i];
    else if (a === '--sym') opts.sym = argv[++i];
    else if (a === '--title') opts.title = argv[++i];
    else if (a === '--cart-type') opts.cartType = Number(argv[++i]);
    else if (a === '--ram-size') opts.ramSize = Number(argv[++i]);
    else if (a === '--rom-banks') opts.romBanks = Number(argv[++i]);
    else if (a === '--pad') opts.padByte = Number(argv[++i]);
    else if (!opts.input) opts.input = a;
    else {
      console.error(`Unknown argument: ${a}`);
      process.exit(1);
    }
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
if (!opts.input) {
  console.error('Usage: node cli.js <input.asm> -o <output.gb> [--sym <out.sym>] [--title NAME] [--cart-type N] [--ram-size N] [--rom-banks N]');
  process.exit(1);
}
if (!opts.output) {
  opts.output = opts.input.replace(/\.asm$/i, '.gb');
}

try {
  const res = assembleFile(opts.input, {
    title: opts.title,
    cartType: opts.cartType,
    ramSize: opts.ramSize,
    romBanks: opts.romBanks || undefined,
    padByte: opts.padByte,
  });
  fs.mkdirSync(path.dirname(path.resolve(opts.output)), { recursive: true });
  fs.writeFileSync(opts.output, res.rom);
  if (opts.sym) {
    fs.mkdirSync(path.dirname(path.resolve(opts.sym)), { recursive: true });
    fs.writeFileSync(opts.sym, res.sym);
  }
  const chkH = res.headerChecksum.toString(16).toUpperCase().padStart(2, '0');
  const chkG = res.globalChecksum.toString(16).toUpperCase().padStart(4, '0');
  console.log(`Built ${opts.output} (${res.rom.length} bytes, ${res.totalBanks} banks, hdr=$${chkH}, glob=$${chkG})`);
} catch (err) {
  if (err instanceof AssemblerError) {
    console.error(err.message);
    process.exit(1);
  }
  throw err;
}
