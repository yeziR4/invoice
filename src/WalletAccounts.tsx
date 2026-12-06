import {useEffect,useState} from 'react';
import type {Address} from 'viem';
import {authorizedAccounts,disconnectWallet,requestWalletAccounts} from './lib/walletAccounts';

type Props={current:string;expected?:string;roles:{address:string;label:string}[];onSelect:(address:Address)=>void;onDisconnect:(revoked:boolean)=>void};
export default function WalletAccounts({current,expected,roles,onSelect,onDisconnect}:Props){
 const [accounts,setAccounts]=useState<Address[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const provider=window.ethereum;
 useEffect(()=>{if(!provider)return;let active=true;const refresh=()=>{authorizedAccounts(provider).then(a=>{if(active)setAccounts(a)}).catch(()=>{if(active)setError('Could not read wallet accounts. Unlock your wallet and try again.')})};refresh();provider.on?.('accountsChanged',refresh);return()=>{active=false;provider.removeListener?.('accountsChanged',refresh)}},[provider]);
 const run=async(fn:()=>Promise<void>)=>{setBusy(true);setError('');try{await fn()}catch(e){setError(e instanceof Error?e.message.slice(0,350):'Wallet request failed.')}finally{setBusy(false)}};
 return <div className="account-chooser">
  <p className="modal-description">Choose which authorized account InvoiceGuard uses. Each signature or transaction still needs your wallet approval.</p>
  {expected&&<div className="account-required"><strong>Required broadcaster</strong><code>{expected}</code></div>}
  {!provider?<p role="alert">Open this site in the browser where MetaMask or your Ethereum wallet is installed.</p>:<>
   <div className="account-list">{accounts.map(address=>{
    const labels=roles.filter(r=>r.address.toLowerCase()===address.toLowerCase()).map(r=>r.label);
    const active=current.toLowerCase()===address.toLowerCase(),required=expected?.toLowerCase()===address.toLowerCase();
    return <button className={`account-option ${active?'active':''} ${required?'required':''}`} key={address} disabled={busy} onClick={()=>run(async()=>{const latest=await authorizedAccounts(provider);if(!latest.some(a=>a.toLowerCase()===address.toLowerCase()))throw new Error('Account permission changed. Choose accounts in MetaMask again.');onSelect(address)})}><span><strong>{labels.join(' · ')||'Wallet account'}{required?' · Required':''}</strong><code>{address}</code></span><span>{active?'Selected':'Use account'}</span></button>
   })}</div>
   {!accounts.length&&<p className="field-help">No accounts authorized yet. Use the button below to connect.</p>}
   <button className="button primary" disabled={busy} onClick={()=>run(async()=>{setAccounts(await requestWalletAccounts(provider))})}>{busy?'Waiting for wallet…':accounts.length?'Choose accounts in MetaMask':'Connect accounts in MetaMask'}</button>
   <p className="field-help">If the broadcaster is missing, choose accounts in MetaMask and authorize it for this site. Then select it above.</p>
  </>}
  {error&&<p className="form-error" role="alert">{error}</p>}
  {current&&<button className="text-button danger-text spaced" disabled={busy} onClick={()=>run(async()=>onDisconnect(await disconnectWallet(provider)))}>Disconnect wallet</button>}
 </div>;
}
