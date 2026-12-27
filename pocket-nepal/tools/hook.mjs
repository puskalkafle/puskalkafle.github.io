// Lets the page's own modules run in Node: `three` is the copy that the page loads.
import { register } from 'node:module';
const J = new URL('../js/', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){ return s==='three'?{url:'${J}three.module.min.js',format:'module',shortCircuit:true}:n(s,c); }
export async function load(u,c,n){ return n(u,u.startsWith('${J}')?{...c,format:'module'}:c); }`));
