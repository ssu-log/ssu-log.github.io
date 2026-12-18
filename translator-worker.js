let translator
async function create(){
 const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js')
 env.allowLocalModels=false
 env.backends.onnx.wasm.numThreads=1
 env.backends.onnx.wasm.proxy=false
 return pipeline('translation','Xenova/opus-mt-ko-en',{device:'wasm',dtype:'q8',progress_callback:p=>{
  if(p.status==='ready'||p.status==='done')postMessage({progress:p.status+' '+(p.file||'')})
 }})
}
onmessage=async({data})=>{
 try{
  translator??=create()
  const pipe=await translator
  const [result]=await pipe(data.text,{max_new_tokens:240,num_beams:2,do_sample:false})
  postMessage({id:data.id,text:result.translation_text})
 }catch(err){postMessage({id:data.id,error:err.message})}
}
