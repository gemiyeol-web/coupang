// Allocate saved item amounts once. Cumulative rounding keeps each item's total exact.
function aggregateCenterSales(records, vat) {
 const centers = new Map();
 const suffix = vat ? 'Vat' : '';
 const empty = () => ({qty:0, sales:0, profit:0});
 function add(target, qty, sales, profit) {
   target.qty += qty;
   target.sales += sales;
   target.profit += profit;
 }
 function post(center, date, item, qty, sales, profit) {
   if (!qty && !sales && !profit) return;
   if (!centers.has(center)) centers.set(center, {center, ...empty(), days:new Map(), products:new Map()});
   const row = centers.get(center);
   add(row, qty, sales, profit);
   if (!row.days.has(date)) row.days.set(date, empty());
   add(row.days.get(date), qty, sales, profit);
   const key = item.skuId || item.name || '';
   if (!row.products.has(key)) row.products.set(key, {name:item.name || '품목 미지정', sku:item.skuId || '', ...empty()});
   add(row.products.get(key), qty, sales, profit);
 }
 for (const rec of records) {
   const allocated = empty();
   for (const item of rec.itemsSummary || []) {
     const qty = Number(item.qty);
     if (!(qty > 0)) continue;
     const sales = Number(item['rev'+suffix] || 0);
     const cost = Number(item['cost'+suffix] ?? (sales - Number(item['profit'+suffix] || 0)));
     const parts = Object.entries(item.byCenter || {}).map(([c,n])=>[c.trim(),Number(n)]).filter(([,n])=>n>0);
     const mapped = parts.reduce((s,[,n])=>s+n,0);
     if (mapped > qty) continue;
     if (mapped < qty) parts.push(['',qty-mapped]);
     let count = 0, lastSales = 0, lastCost = 0;
     for (const [center,n] of parts) {
       count += n;
       const nextSales = Math.round(sales*count/qty);
       const nextCost = Math.round(cost*count/qty);
       const amount = nextSales-lastSales;
       post(center,rec.date,item,n,amount,amount-(nextCost-lastCost));
       lastSales = nextSales;
       lastCost = nextCost;
     }
     add(allocated,qty,sales,sales-cost);
   }
   // Manual entries and older records can have totals without a center breakdown.
   const sales = Number(rec['revenue'+suffix] ?? allocated.sales);
   const profit = Number(rec['profit'+suffix] ?? (sales-Number(rec['cost'+suffix] ?? (sales-allocated.profit))));
   post('',rec.date,{},Number(rec.mappedQty ?? rec.confirmedQty ?? allocated.qty)-allocated.qty,
     sales-allocated.sales,profit-allocated.profit);
 }
 return [...centers.values()].sort((a,b)=>b.sales-a.sales || b.qty-a.qty || a.center.localeCompare(b.center,'ko'));
}
