import { isAddress, keccak256, toBytes, type Address } from 'viem';
export type InvoiceStatus = 'ready'|'review'|'blocked'|'paid'|'rejected';
export type Invoice = {id:string;vendor:string;ens?:string;address:Address;description:string;amount:number;due:string;category:string;status:InvoiceStatus;reason:string;createdAt:string;paidAt?:string;approval?:boolean;txHash?:string};
export type Policy = {autoLimit:number;paymentLimit:number;dailyLimit:number;paused:boolean;vendors:Address[]};
export type AuditEvent = {id:string;at:string;invoiceId?:string;title:string;detail:string;kind:'payment'|'review'|'blocked'|'policy'|'created';txHash?:string;mode:'sandbox'|'sepolia'};
export const addresses = {northstar:'0x1111111111111111111111111111111111111111',pixel:'0x2222222222222222222222222222222222222222',cloud:'0x3333333333333333333333333333333333333333',unknown:'0x4444444444444444444444444444444444444444'} as const;
export const defaultPolicy: Policy={autoLimit:250,paymentLimit:1500,dailyLimit:2500,paused:false,vendors:[addresses.northstar,addresses.pixel,addresses.cloud]};
export const money=(value:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:2}).format(value);
export const short=(address:string)=>`${address.slice(0,6)}…${address.slice(-4)}`;
export const invoiceHash=(invoice: Pick<Invoice,'id'>)=>keccak256(toBytes(invoice.id.trim().toLowerCase()));
export function assess(invoice:Pick<Invoice,'amount'|'address'>,policy:Policy,spent:number,approved=false): {status:InvoiceStatus;reason:string} {
  if(policy.paused) return {status:'blocked',reason:'Treasury payments are paused by your reviewer.'};
  if(!isAddress(invoice.address)||!policy.vendors.some(a=>a.toLowerCase()===invoice.address.toLowerCase())) return {status:'blocked',reason:'Recipient is outside your approved vendor list.'};
  if(!Number.isFinite(invoice.amount)||invoice.amount<=0||Math.round(invoice.amount*100)!==invoice.amount*100 && Math.abs(Math.round(invoice.amount*100)-invoice.amount*100)>1e-7) return {status:'blocked',reason:'Enter a positive amount with at most two decimal places.'};
  if(invoice.amount>policy.paymentLimit) return {status:'blocked',reason:`Exceeds the ${money(policy.paymentLimit)} per-payment limit.`};
  if(invoice.amount+spent>policy.dailyLimit) return {status:'blocked',reason:`Would exceed the ${money(policy.dailyLimit)} daily budget.`};
  if(invoice.amount>policy.autoLimit&&!approved) return {status:'review',reason:`Above the ${money(policy.autoLimit)} agent limit. A human must approve this exact payment.`};
  return {status:'ready',reason:approved?'Exact payment approved by the reviewer. All mandate checks pass.':'Approved vendor. Amount is within the agent mandate.'};
}
export function seedInvoices():Invoice[]{
  const base={due:'Dec 06, 2026',createdAt:new Date().toISOString()};
  return [
    {...base,id:'INV-1042',vendor:'Northstar Studio',ens:'northstar.eth',address:addresses.northstar,description:'Brand assets · December retainer',amount:180,category:'Design',status:'ready',reason:'Approved vendor. Amount is within the agent mandate.'},
    {...base,id:'INV-1041',vendor:'Pixel & Co.',ens:'pixelstudio.eth',address:addresses.pixel,description:'Product design · sprint 04',amount:840,category:'Design',status:'review',reason:'Above the $250.00 agent limit. A human must approve this exact payment.'},
    {...base,id:'INV-1040',vendor:'Cloudline',ens:'cloudline.eth',address:addresses.cloud,description:'Compute & infrastructure · November',amount:96,category:'Infrastructure',status:'ready',reason:'Approved vendor. Amount is within the agent mandate.'},
    {...base,id:'INV-1039',vendor:'Unrecognized recipient',address:addresses.unknown,description:'Invoice with a changed payment address',amount:320,category:'Services',status:'blocked',reason:'Recipient is outside your approved vendor list.'},
  ];
}
export function parseInvoice(text:string):Pick<Invoice,'id'|'vendor'|'address'|'description'|'amount'|'category'> {
  const get=(key:string)=>text.match(new RegExp(`^${key}\\s*:\\s*(.+)$`,'im'))?.[1]?.trim();
  const vendor=get('Vendor'),id=get('Invoice'),amount=Number(get('Amount')?.replace(/[$,]/g,'')),address=get('Address');
  if(!vendor||!id||!address||!isAddress(address)||!Number.isFinite(amount)||amount<=0||!/^(?:\d+)(?:\.\d{1,2})?$/.test(get('Amount')?.replace(/[$,]/g,'')??'')) throw new Error('Include Vendor, Invoice, Amount (up to 2 decimals), and a valid Address on separate lines.');
  if(vendor.length>100||id.length>80)throw new Error('Vendor must be under 100 characters and invoice ID under 80 characters.');
  return {id,vendor,address,amount,description:get('Description')??'Vendor invoice',category:get('Category')??'Services'};
}
