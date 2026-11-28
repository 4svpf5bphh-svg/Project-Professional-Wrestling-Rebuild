const dollars=new Intl.NumberFormat("en-US",{
 style:"currency",currency:"USD",maximumFractionDigits:0,
});
export const formatDollars=(value:number)=>dollars.format(value);
