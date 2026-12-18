window.pieces={};
async function unpack(k) {
 const b=atob(pieces[k]),raw=new Uint8Array(b.length);
 for(let i=0;i<b.length;i++)raw[i]=b.charCodeAt(i);
 const gs=new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"));
 return (await new Response(gs).arrayBuffer());
}
async function unpackMesh(k){
 const buf=await unpack(k),n=new Uint32Array(buf,0,1)[0],positions=Float32Array.from(new Int16Array(buf,4,n*3), x=>x/20000),indices=new Uint32Array(buf.slice(4+6*n));
 return {positions,indices};
}
