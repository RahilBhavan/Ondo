// Synthetic providers for the CLI integration test only. No network reads.
const start=16_308_190;
const startTime=Date.parse('2023-01-01')/1000;
const end=Date.parse('2026-10-19')/1000;
const hex=n=>'0x'+n.toString(16);
globalThis.fetch=async(url,opts)=>{
  if(url.includes('stablecoins.llama.fi')) {
    const tokens=[];
    for(let date=startTime+86400;date<=end;date+=604800)
      tokens.push({date,circulating:{peggedUSD:1}});
    return Response.json({chainBalances:{Ethereum:{tokens}}});
  }
  if(url.includes('fred.stlouisfed.org')){
    if(process.env.FAIL_RATES && url.includes('id=DFF')) return new Response('',{status:503});
    let csv='date,value\n';
    for(let d=startTime;d<=end;d+=86400) csv+=new Date(d*1000).toISOString().slice(0,10)+',1\n';
    return new Response(csv);
  }
  const {method,params}=JSON.parse(opts.body);
  if(method==='eth_getBlockByNumber'){
    const n=params[0]==='finalized'?start+1400:Number(params[0]);
    return Response.json({result:{number:hex(n),hash:'synthetic-'+n,timestamp:hex(startTime+(n-start)*86400)}});
  }
  if(method==='eth_getLogs'){
    const [{fromBlock,toBlock,address,topics}]=params;
    if(Number(toBlock)-Number(fromBlock)>1000) return Response.json({error:'range too large'});
    if(Number(fromBlock)>start) return Response.json({result:[]});
    const word='0'.repeat(63)+'1';
    const log={blockNumber:hex(start),blockHash:'fixture',logIndex:'0x1',transactionHash:'fixture',address,
      topics:[topics[0],topics[1]||'0x'+word,topics[2]||'0x'+word],data:'0x'+word.repeat(5)};
    return Response.json({result:[log,log]});
  }
  throw Error('Unexpected request '+method);
};
