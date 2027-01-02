const { send, guard, db } = require('../lib/api');
module.exports = async function handler(req,res){
 try{
  const user=await guard(req,res,{method:'GET',route:'access',limit:30});if(!user)return;
  const rows=await db('subscriptions?user_id=eq.'+encodeURIComponent(user.id)+'&select=plan_slug,price_egp,billing_interval,status,trial_started_at,trial_ends_at,current_period_start,current_period_end,cancel_at_period_end&limit=1');
  const s=rows[0]||null,now=Date.now();
  const trial=!!s&&s.status==='trialing'&&new Date(s.trial_ends_at).getTime()>now;
  const paid=!!s&&s.status==='active'&&!!s.current_period_end&&new Date(s.current_period_end).getTime()>now;
  return send(res,200,{access:trial||paid,status:trial?'trialing':paid?'active':s?(s.status==='canceled'?'canceled':'expired'):'no_subscription',plan:'premium-monthly',price_egp:49,billing_interval:'month',trial_started_at:s?.trial_started_at||null,trial_ends_at:s?.trial_ends_at||null,current_period_start:s?.current_period_start||null,current_period_end:s?.current_period_end||null,cancel_at_period_end:!!s?.cancel_at_period_end});
 }catch(e){console.error('access API:',e);return send(res,500,{error:'Could not check your Medixa membership.'})}
};
