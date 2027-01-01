import {mkdir, writeFile, readFile} from 'node:fs/promises';
const source = await readFile('cart.js', 'utf8');
await mkdir('dist', {recursive:true});
await writeFile('dist/index.html', `<!doctype html>
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Cart lab</title>
<style>body{background:#102137;color:white;text-align:center;font:24px system-ui;padding:10vh}button{background:#abefd3;padding:16px 32px;border-radius:12px;font:inherit}</style>
<h1>Cart lab</h1><button>Add item</button><p>Items: 0</p>
<script type="module">
${source}
let count=0;
document.querySelector('button').onclick=()=>{
  count=addItem(count);
  document.querySelector('p').textContent='Items: '+count;
};
</script>`);
console.log('Built dist/index.html');
