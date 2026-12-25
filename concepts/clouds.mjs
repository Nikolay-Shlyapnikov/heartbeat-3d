import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {FloatType} from 'three';
import fs from 'node:fs';
import {deflateSync,crc32} from 'node:zlib';
// Keep just the visible field of the 4K HDRI in a lightweight sky map.
const file=fs.readFileSync(process.argv[2]);
const {data,width,height}=new HDRLoader().setDataType(FloatType).parse(file.buffer);
const w=1600,h=512,raw=Buffer.alloc((3*w+1)*h);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const i=4*((height/2-h+y)*width+Math.floor(width*.295)-w/2+x);
 for(let c=0;c<3;c++){
  const n=data[i+c]*[1.76,2.1,2.18][c];
  raw[y*(3*w+1)+x*3+c+1]=Math.round(255*Math.pow(n/(1+n),.455));
 }
}
function chunk(type,payload){
 const b=Buffer.alloc(payload.length+12);
 b.writeUInt32BE(payload.length);b.write(type,4);payload.copy(b,8);
 b.writeUInt32BE(crc32(b.subarray(4,-4)),b.length-4);return b
}
const header=Buffer.alloc(13);header.writeUInt32BE(w);header.writeUInt32BE(h,4);header[8]=8;header[9]=2;
fs.writeFileSync('public/media/sky/clouds.png',Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]));
