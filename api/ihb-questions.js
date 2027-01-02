// IHB question content is returned only to users with an active site-wide Premium trial or subscription.
const { applySecurityHeaders, rateLimit } = require('../lib/security');
const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
async function supabaseGet(path) {
 const response=await fetch(`${SUPABASE_URL}/rest/v1/${path}`,{headers:{apikey:SERVICE_ROLE_KEY,Authorization:`Bearer ${SERVICE_ROLE_KEY}`}});
 if(!response.ok)throw new Error(`Supabase query failed: ${response.status}`);
 return response.json();
}
module.exports=async function handler(req,res){
 applySecurityHeaders(res);res.setHeader('Vary','Authorization');res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
 if(!SUPABASE_URL||!SERVICE_ROLE_KEY)return res.status(503).json({error:'Medixa content service is not configured yet.'});
 try{
  const allowed=await rateLimit({req,route:'ihb-questions',limit:30,windowSeconds:60});
  if(!allowed)return res.status(429).setHeader('Retry-After','60').json({error:'Too many requests. Please wait a minute and try again.'});
  const token=String(req.headers.authorization||'').replace(/^Bearer\\s+/i,'');
  if(!token)return res.status(401).json({error:'Sign in to access Medixa Premium.'});
  const auth=await fetch(`${SUPABASE_URL}/auth/v1/user`,{headers:{apikey:SERVICE_ROLE_KEY,Authorization:`Bearer ${token}`}});
  if(!auth.ok)return res.status(401).json({error:'Your session has expired. Sign in again.'});
  const user=await auth.json();
  const subscriptions=await supabaseGet('subscriptions?user_id=eq.'+encodeURIComponent(user.id)+'&select=status,trial_ends_at,current_period_end&limit=1');
  const s=subscriptions[0],now=Date.now();
  const premium=!!s&&((s.status==='trialing'&&new Date(s.trial_ends_at).getTime()>now)||(s.status==='active'&&!!s.current_period_end&&new Date(s.current_period_end).getTime()>now));
  if(!premium)return res.status(403).json({error:'Your Medixa Premium trial or subscription is not active.'});
  const products=await supabaseGet('products?slug=eq.ihb-q-bank&select=id,active');
  if(!products.length||!products[0].active)return res.status(503).json({error:'IHB question bank is not available.'});
  const items=await supabaseGet('learning_items?product_id=eq.'+products[0].id+'&published=eq.true&select=content,sort_order&order=sort_order.asc');
  const questions=items.map(item=>item.content).filter(Boolean);
  return res.status(200).json({premium:true,total:items.length,available:questions.length,questions});
 }catch(error){console.error('IHB content endpoint error:',error);return res.status(500).json({error:'Could not load IHB questions. Please try again.'})}
};
