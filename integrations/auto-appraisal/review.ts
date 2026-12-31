export function estimateDraft(lines:{part:string;operation:string;tenths:number;cents:number;source:string}[],hoursPerDay:number){
  const rows=lines.map((line,i)=>{
    if(!line.source.trim() || ![line.tenths,line.cents].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=100000000)) throw Error('Invalid estimate input')
    return [i+1,line.operation,line.part,(line.tenths/10).toFixed(1),(line.cents/100).toFixed(2),line.source]
      .map(v=>String(v).replace(/[\t\r\n]/g,' ').replace(/^\s*[=+@-]/,"'$&")).join('\t')
  })
  const tenths=lines.reduce((sum,l)=>sum+l.tenths,0)
  return {rows,hours:tenths/10,days:tenths>0&&hoursPerDay>0?Math.ceil(tenths/(10*hoursPerDay)):null,
    totalCents:lines.reduce((sum,l)=>sum+l.cents,0)}
}
