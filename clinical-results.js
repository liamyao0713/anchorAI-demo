/* Per-run structured evidence, projected by the same API that produced the answer. */
/* Read-only display of this run's archived retrieval decisions. */
var RetrievalReceipt = (() => {
 const modes={native:['原生选材','Native selection'],type_only:['按条目校正研究类型','Item-level design correction'],priority:['按题型优先','Question-type priority'],corrected_priority:['校正后按题型优先','Design correction and priority'],family:['类内评分后按题型优先','Within-family scoring and priority']};
 const reasons={postrank_disease:['精排后病种筛除','Disease mismatch after scoring'],postrank_jev_rejected:['精排后 Jev 未保留','Withheld by post-ranking Jev'],outside_postrank_review:['在本组精排后核验窗口之外','Outside the group review window'],outside_selection_window:['在选材窗口之外','Outside selection window'],preferred:['按优先次序选择','Priority selection'],supplement:['补足材料','Supplement'],generic:['按通用次序选择','Generic selection'],native:['原生次序','Native order']};
 const families={rct:['随机试验','Randomized trial'],trial:['试验','Trial'],synthesis:['证据综合','Synthesis'],guideline:['指南','Guideline'],diagnostic:['诊断','Diagnostic'],cohort:['队列','Cohort'],observation:['观察研究','Observational'],other:['其他','Other']};
 const phases={channels_fusion_and_loading:['全库双路检索、入口融合及加载','Full-index recall, fusion and loading'],native_scoring:['原生精排','Native scoring'],selection_order:['选材次序','Selection ordering'],postrank_review:['精排后组内核验','Post-ranking review'],citation_scoring:['原答补引评分','Citation scoring'],citation_review:['原答引用核验','Citation review'],recall_cache_read:['读取召回缓存','Recall cache read'],score_cache_read:['读取评分缓存','Scoring cache read']};
 function point(parent,text,tag='p'){const el=document.createElement(tag);el.textContent=text;parent.append(el);return el}
 const label=(map,x,zh)=>map[x]?.[zh?0:1]??x??(zh?'未记录':'unrecorded');
 const capReasons={
  "already_full": [
    "初选已达到本组目标",
    "Baseline already met the group target"
  ],
  "target_reached": [
    "补选已达到本组目标",
    "Additional selections met the group target"
  ],
  "no_reviewed_candidate": [
    "没有其余已复核且可用的条目",
    "No further reviewed, eligible item"
  ],
  "global_budget": [
    "已达整题非原引用条数上限",
    "The question-wide noncitation limit was reached"
  ],
  "native_paper_limit": [
    "受另行配置的每篇自选上限限制",
    "A separately configured per-paper selection limit was reached"
  ],
  "same_value_cluster": [
    "相同数值簇去重后没有更多可选项",
    "No further eligible item after deduplicating value clusters"
  ],
  "shared_paper_capacity": [
    "受整题共享篇额限制",
    "Limited by the shared per-paper allowance"
  ],
  "reviewed_candidates_exhausted": [
    "本组已复核且可用的条目用尽",
    "All reviewed, eligible items in this group were exhausted"
  ]
};
 const reviewStops={
  "filled": [
    "已达到复核选材条件",
    "Review requirements were met"
  ],
  "depth": [
    "达到当次复核深度上限",
    "The recorded review-depth limit was reached"
  ],
  "exhausted": [
    "候选序列已看完",
    "The candidate sequence was exhausted"
  ],
  "jev_service_failure": [
    "Jev 服务故障，复核中止",
    "Review stopped after a Jev service failure"
  ]
};

 function paperCap(parent,review,zh){
  const c=review?.paper_cap;
  if(!c)return;
  const say=(cn,en)=>point(parent,zh?cn:en);
  const n=value=>Number.isSafeInteger(value)&&value>=0?value:(zh?'未记录':'unrecorded');
  if(c.version!=='dynamic-paper-cap/1'){
   if(!Number.isSafeInteger(c.cap)||c.cap<0)return;
   if(c.version==='paper-cap/1'&&c.scope==='question_distinct_items'){
    if(c.cap===0)say('当次自选未设每篇条数上限。','No per-paper item limit was set for this run.');
    else say('当次自选：整题各组共享，每篇最多 '+c.cap+' 个不同证据条目。','Recorded selection: up to '+c.cap+' distinct items per paper, shared across groups.');
   }else say('当次记录的每篇额度：'+c.cap+'。','Recorded per-paper limit: '+c.cap+'.');
   return;
  }
  const added=Array.isArray(c.added)?c.added.length:null;
  say('本组自选（送答裁剪前）：初选 '+n(c.baseline_count)+' 条，补选 '+n(added)+' 条，共 '+n(c.selected_count)+' 条；本组目标 '+n(c.target)+' 条。',
      'Group selection before packet trimming: '+n(c.baseline_count)+' baseline + '+n(added)+' additional = '+n(c.selected_count)+' selected; group target '+n(c.target)+'.');
  say('按论文去重计额：初始每篇 '+n(c.base_cap)+' 条，本次整题各组共享上限 '+n(c.cap)+' 条，本组补选所需共享篇额 '+n(c.effective_cap)+' 条（含初始额度）。',
      'Distinct evidence per paper: baseline '+n(c.base_cap)+', final shared limit '+n(c.cap)+' across the question, allowance needed by this group '+n(c.effective_cap)+' (including the baseline).');
  if(added>0&&c.added_roles){
   const roles=c.added.map(id=>c.added_roles[id]);
   if(roles.every(role=>['confirmed','floor','uncertain'].includes(role))){
    const count=role=>roles.filter(x=>x===role).length;
    say('补选构成：明确相关 '+count('confirmed')+' 条，按文献类型保留 '+count('floor')+' 条，按原规则可递补的未定类 '+count('uncertain')+' 条。',
        'Additional selections: '+count('confirmed')+' confirmed relevant, '+count('floor')+' retained by study type, '+count('uncertain')+' eligible reserves under the recorded uncertainty rule.');
   }
  }
  if(Number.isSafeInteger(c.extra_jev_calls)&&c.extra_jev_calls>=0)say('补选阶段新增 Jev 调用 '+c.extra_jev_calls+' 次。','Additional Jev calls during allocation: '+c.extra_jev_calls+'.');
  if(c.reason){const reason=capReasons[c.reason];say('本组补选结果：'+(reason?.[0]??'已记录其他限制')+'。','Group selection outcome: '+(reason?.[1]??'Other recorded constraint')+'.');}
  const stop=review.stop??c.stop;
  if(stop){const value=reviewStops[stop];say('排后复核：'+(value?.[0]??'原记录给出其他停止原因')+'。','Post-ranking review: '+(value?.[1]??'Other recorded stopping condition')+'.');}
 }
 function group(parent,g,zh=true){
  const f=g?.fusion_entry,s=g?.selection_policy;
  const line=(cn,en)=>point(parent,zh?cn:en);
  if(f?.effective==='full_rrf'){
   const n=x=>x??'—', p=g.postrank_review, d=g.postrank_disease;
   line('全库入口：向量 '+n(f.dense_total)+' 条，词法 '+n(f.lexical_total)+' 条。双路倒数名次之和 ≥ '+n(f.tau)+'，本组 '+n(f.admitted)+' 条进入精排。','Full-index entry: '+n(f.dense_total)+' dense and '+n(f.lexical_total)+' lexical. Combined reciprocal rank ≥ '+n(f.tau)+' admitted '+n(f.admitted)+' items.');
   if(d?.before!=null)line('精排后病种核查 '+d.before+' → '+n(d.after)+' 条。','After scoring, disease check: '+d.before+' → '+n(d.after)+'.');
   if(p)line('精排后 Jev '+(p.enabled==null?'状态未存':p.enabled?'开启':'关闭')+'，核验 '+n(p.reviewed)+' 条，未核验 '+n(p.not_reviewed)+' 条。','Post-ranking Jev '+(p.enabled==null?'state unrecorded':p.enabled?'on':'off')+': reviewed '+n(p.reviewed)+', not reviewed '+n(p.not_reviewed)+'.');
   const times=Object.entries(phases).filter(([k])=>Number.isFinite(f.timings_ms?.[k])&&f.timings_ms[k]>=0);
   if(times.length){const block=document.createElement('details');parent.append(block);point(block,zh?'查看本组实测耗时（毫秒）':'Recorded group timings (ms)','summary');
    for(const [key,name] of times)point(block,name[zh?0:1]+' · '+f.timings_ms[key].toLocaleString(zh?'zh-CN':'en-US',{maximumFractionDigits:3})+' ms');
    point(block,zh?'来源：本次检索引擎在本组各环节累计的实测时间。':'Source: elapsed time accumulated by the retrieval engine for each stage in this group.','small');}
  }
  paperCap(parent,g?.postrank_review,zh);
  if(s?.effective){
   const extra=s.requested!==s.effective? (' · '+(zh?'请求 ':'Requested ')+label(modes,s.requested,zh)+' · '+(s.reason??'')):'';
   line('实际选材：'+label(modes,s.effective,true)+extra,'Effective selection: '+label(modes,s.effective,false)+extra);
  }
 }
 function item(parent,r,zh=true,group){
  const cap=group?.postrank_review?.paper_cap;
  if(cap?.version==='dynamic-paper-cap/1'&&Array.isArray(cap.added)&&cap.added.includes(r?.id)){
   point(parent,zh?'本组补选：按整题共享篇额从本组已复核的可用条目中补入（送答裁剪前）。':'Additional group selection from reviewed, eligible items under the shared paper allowance, before packet trimming.');
  }
  const f=r?.fusion_entry, s=r?.study_selection, n=x=>x??'—';
  if(f)point(parent,(zh?'全库入口 · 向量第 ':'Index entry · dense #')+n(f.dense_rank)+(zh?'，词法第 ':' · lexical #')+n(f.lexical_rank)+(zh?'，入口融合分 ':' · entry fusion ')+n(f.score)+(zh?'，入口第 ':' · entry #')+n(f.rank));
  if(s)point(parent,(zh?'研究类别 ':'Study family ')+label(families,s.family,zh)+(zh?' · 类内分 ':' · family score ')+n(s.class_score??s.formula?.score)+(zh?' · 类内名次 ':' · family rank ')+n(s.within_rank)+(zh?' · 选材次序 ':' · selection position ')+n(s.position)+' · '+label(reasons,s.reason,zh)+(s.sent_in_group==null?'':s.sent_in_group?(zh?' · 已入本组材料':' · included in group packet'):(zh?' · 未入本组材料':' · outside group packet')));
  if(reasons[r?.why])point(parent,label(reasons,r.why,zh));
 }
 function totals(groups){
  if(!Array.isArray(groups)||!groups.length)return null;
  const unique=new Set();let memberships=0;
  for(const g of groups){const f=g.fusion_entry;if(!f||!Number.isInteger(f.admitted)||!Array.isArray(g.items))return null;
   const ids=new Set(g.items.filter(x=>x.fusion_entry&&x.id).map(x=>x.id));if(ids.size!==f.admitted)return null;
   for(const id of ids)unique.add(id);memberships+=ids.size}
  return {unique:unique.size,memberships};
 }
 function run(parent,t,zh=true,source){if(t&&Number.isInteger(t.memberships)&&Number.isInteger(t.unique))point(parent,(zh?'全题达线 ':'Across groups: ')+t.memberships+(zh?' 组次，按证据去重 ':' memberships, ')+t.unique+(zh?' 条。':' unique items.')+(source==='recorded'?(zh?'取自本次服务端汇总。':'Recorded by the retrieval service.'):(zh?'按各组完整达线清单复核。':'Calculated from complete group entries.')))}
 function budget(parent,b,zh=true){
  if(!b||!Object.keys(b).length)return;
  const box=document.createElement('details');parent.append(box);point(box,zh?'B 的实际输入预算':'Recorded B input budget','summary');
  const keys={evidence_budget_chars_before:['材料裁剪前字符','Evidence chars before trimming'],evidence_budget_limit:['材料字符限额','Evidence character limit'],evidence_budget_chars:['材料裁剪后字符','Evidence chars after trimming'],items_trimmed_for_size:['材料裁去条数','Items removed from evidence'],items_trimmed_to_fit_prompt:['整请求另裁条数','Items removed from full request'],prompt_chars:['基础请求字符','Base request chars'],input_limit_chars:['整请求字符限额','Full request limit'],trimmed_for_size_unique_items:['跨轮裁剪去重条目','Unique items trimmed across passes'],over_global_cap_unique_items:['因全题条数上限移出','Unique items over global cap'],below_r_floor_unique_items:['因相关性门槛移出','Unique items below relevance floor']};
  for(const [k,v] of Object.entries(keys))if(Number.isInteger(b[k]))point(box,v[zh?0:1]+' · '+b[k]);
 }
 return {group,item,totals,run,budget};
})();

window.ClinicalResults = (() => {
  const gateway = "https://review.882498.xyz";
  let transfer = null;
  let rendered = "";
  function el(tag, text) {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = String(text);
    return n;
  }
  function details(title) {
    const n = el("details"); n.append(el("summary", title)); return n;
  }
  function number(value) { return value === undefined || value === null ? "—" : value; }
  window.addEventListener("message", event => {
    if (!transfer || event.origin !== gateway || event.source !== transfer.child || event.data !== "anchor-case-ready") return;
    event.source.postMessage({type:"anchor-case-draft", record:transfer.record},gateway);
  });
  function render(response, lang) {
    const root = document.getElementById("aw-clinical-evidence");
    const review = response?.anchor_review;
    const data = review?.retrieval;
    const zh = lang === "zh" || document.documentElement.lang.startsWith("zh");
    const tr = (cn,en) => zh ? cn : en;
    const key = (response?.query_id || "") + (zh ? "zh" : "en");
    if (!root || rendered === key) return;
    rendered = key;
    root.replaceChildren();
    const validation = review?.validation?.status;
    const extraction = data?.pico_extraction;
    root.hidden = !data?.intervention_scope && !data?.profile && data?.status !== "failed" && !validation && !extraction;
    if (root.hidden) return;
    root.append(el("h2",tr("本次检索与出处","Evidence and sources for this run")));
    RetrievalReceipt.budget(root,data?.input_budget,zh);
    RetrievalReceipt.run(root,data?.fusion_totals??RetrievalReceipt.totals(data?.groups),zh,data?.fusion_totals?'recorded':'complete_rows');
    const effectiveRecall=data?.profile?.recall_policy;
    if(effectiveRecall?.effective==='native')root.append(el('p',tr('使用该算法原生召回通道','Using the native recall channels for this method')));

    const readable=v=>v==null?'—':Array.isArray(v)?v.map(readable).join(' / '):typeof v==='object'?Object.entries(v).map(([k,x])=>k+' '+readable(x)).join(' · '):String(v);
    const scope=data?.intervention_scope;
// Read only the rule saved with this group. An older run cannot inherit today's policy.
function semanticSummary(g,zh=true){
 const t=(a,b)=>zh?a:b;
 const v=g.admission_version||g.version;
 if(v!=='intervention/jev-1')return v==='intervention/5'?t('当次采用原干预臂规则','Recorded intervention-arm rule')+' · '+v:'';
 const n=g.review_count??g.review_ids?.length??'—';
 return [t('Jev 按组判断相关性','Jev group relevance'),v,
   g.degraded===true?t('部分或全部判断缺失。缺判条目未用于回答','Some or all decisions were unavailable. Missing decisions were withheld'):g.degraded===false?t('未记录判定故障','No decision failure recorded'):t('故障状态未存','Failure status unavailable'),
   t('仅供查阅 ','Review only ')+n,
   t('只有明确相关且通过冲突和来源核查的条目可参加选材。仍需核对人群、结局与时间。','Only affirmative matches passing source and conflict checks qualify for selection. Check population, outcome and time separately.')].join(' · ');
}
function semanticRow(v,zh=true){
 if(!v||(!v.basis&&!String(v.reason||'').startsWith('jev_')))return '';
 const t=(a,b)=>zh?a:b;
 const labels={
 jev_relevant:['Jev 判本组相关，可参加选材','Relevant to this group and eligible for selection'],
 jev_review_only:['未获明确相关判定，仅供查阅','No affirmative match, review only'],
 jev_missing:['缺少有效判定，未用于本组回答','Decision unavailable, withheld from this group'],
 jev_rejected:['明确排除','Rejected'],
 paper_disease_conflict:['病种冲突','Disease mismatch'],population_conflict:['人群冲突','Population mismatch'],
 source_unavailable:['来源未核准','Source unavailable'],different_named_drug:['明确药物冲突','Different named drug'],
 citation_population_unconfirmed:['补引人群未确认','Citation population unconfirmed'],
 gate_or_age_exclusion:['前筛或年龄限制','Screening or age exclusion']};
 const choices={relevant:['相关','Relevant'],uncertain:['不确定','Uncertain'],unrelated:['无关','Unrelated']};
 const pair=labels[v.reason],vote=choices[v.choice];
 return [v.basis==='a_quote'?t('核查原引','Citation check'):v.basis==='question'?t('问题组','Question group'):'',
 vote?'Jev '+t(...vote):'',pair?t(...pair):String(v.reason||'').replaceAll('_',' '),
 v.eligible?t('不保证入包或直接支持','Selection and direct support are not guaranteed'):t('未获本组临床准入','Not eligible in this group')].filter(Boolean).join(' · ');
}

function backgroundView(parent,groups,opts,zh=true){
 const tr=(a,b)=>zh?a:b;
 const node=(p,t,s)=>{const e=document.createElement(t);if(s!=null)e.textContent=s;p.append(e);return e};
 const view=(p,s)=>{let d=node(p,'details');d.style.overflowWrap='anywhere';node(d,'summary',s);return d};
 const plain=v=>Array.isArray(v)?v.map(plain).join(' · '):v&&typeof v==='object'?Object.entries(v).map(([k,x])=>k+' '+plain(x)).join(' · '):String(v??'');
 if(opts){node(parent,'p',[['intervention_required',tr('按组准入','Group eligibility')],['pico_swap',tr('保守替换','Conservative replacement')],['disease_first',tr('病种优先请求','Disease-first request')],['disease_include_untagged',tr('优先时未标共同竞争','Include untagged when eligible')]].map(([k,t])=>t+' '+(opts[k]?.enabled===true?tr('开','on'):opts[k]?.enabled===false?tr('关','off'):tr('未记录','unknown'))).join(' · '))}
 for(const g of groups||[]){
  const note=semanticSummary(g,zh);if(note)node(parent,'p',g.id+' · '+note);
  const rows=g.background;if(!Array.isArray(rows))continue;
  const d=view(parent,g.id+' · '+tr('背景材料','Background only')+' · '+rows.length);
  node(d,'p',tr('这些条目只供核对上下文，未作为本组回答材料，不占用临床预算。请核对实际干预、对照和结局。','For context only. Excluded from this group’s answer material and clinical budget. Check the intervention, comparator and outcome.'));
  const q=node(d,'input');q.type='search';q.placeholder=tr('筛选标题、PMID、原因或原句','Filter title, PMID, reason or excerpt');q.style.maxWidth='100%';q.setAttribute('aria-label',q.placeholder);q.hidden=rows.length<5;
  const cards=rows.map(v=>{
    const e=view(d,[v.rank?'#'+v.rank:'',v.title,v.pmid?'PMID '+v.pmid:''].filter(Boolean).join(' · '));
    node(e,'p',tr('未作为本组回答依据。原因 ','Withheld from this group. Reason ')+String(v.reason||'').replaceAll('_',' '));
    for(const [k,x] of Object.entries(v.observed||{}))if(plain(x))node(e,'p',({I:tr('干预','Intervention'),C:tr('对照','Comparator'),O:tr('结局','Outcome'),P:tr('人群','Population')})[k]+' · '+plain(x));
    if(/^\d+$/.test(String(v.pmid))){const a=node(e,'a','PubMed '+v.pmid);a.href='https://pubmed.ncbi.nlm.nih.gov/'+v.pmid+'/';a.target='_blank';a.rel='noopener noreferrer'}
    for(const a of v.quotes||[]){node(e,'blockquote',a.quote).style.whiteSpace='pre-wrap';node(e,'p',plain(a.locations)||tr('页码未记录','Page not recorded'));node(e,'small',a.anchor_id)}
    node(e,'p',[v.item_id,v.doi,v.snapshot_id].filter(Boolean).join(' · '));return e
  });
  q.oninput=()=>cards.forEach(e=>e.hidden=!e.textContent.toLowerCase().includes(q.value.trim().toLowerCase()));
 }
}

    backgroundView(root,scope?.groups?.map(g=>{
      const stored=data.groups?.find(x=>x.id===g.id)?.pico_match?.intervention;
      return {...g,admission_version:g.admission_version??stored?.version};
    }),data?.program_origin?.selection_options,zh);
    if(data.program_origin?.jev_selection){
      const enabled=data.program_origin.jev_selection.enabled;
      root.append(el('p','Jev '+(enabled?tr('开','on'):tr('关','off'))+' · '+({request:tr('本次指定','this request'),configuration:tr('工作配置','workspace'),default:tr('默认','default')}[data.program_origin.jev_selection.source]||'')));
    }
    if(scope){
      const box=el('section','');box.style.overflowWrap='anywhere';
      box.append(el('h3',tr('本组材料范围','Group evidence coverage')));
      for(const g of scope.groups||[]){
        box.append(el('p',g.id+' · '+(g.count===0?tr('本组没有可用于回答的材料。不能据此断言无效。','No usable material for this group. This does not establish lack of effect.'):tr('本组材料 ','Material assigned to this group ')+readable(g.count))));
      }
      if(scope.notice_en)box.append(el('p',scope.notice_en));
      const only=scope.verification_only;
      if(Array.isArray(only)){
        const list=details(tr('仅供核查原答引文，未交给 B','Original citation checks only, withheld from B')+' · '+only.length);
        const papers=new Map();
        for(const row of only){
          const key=[row.title,row.pmid&&'PMID '+row.pmid].filter(Boolean).join(' · ')||tr('书目未存','Bibliography unavailable');
          if(!papers.has(key))papers.set(key,[]);
          papers.get(key).push(row.item_id);
        }
        for(const [title,ids] of papers){
          const paper=details(title+' · '+ids.length);
          for(const id of ids)paper.append(el('p',id||'—'));
          list.append(paper);
        }
        box.append(list);
      }
      box.append(el('small',tr('通过本组选材仍需核对人群、对照、结局和随访。入包不保证最终引用。','Check population, comparator, endpoint and follow-up separately. Inclusion does not imply citation.')));
      root.append(box);
    }
    const ivName=x=>zh?({"no_positive_arm": "未找到实际使用目标干预的比较臂", "missing_arms": "原条目未提供比较臂", "multiple_values_not_aligned": "多个取值不能可靠配对", "explicit_arm": "比较臂明确包含目标干预", "no_specific_intervention": "本组不限定特定干预", "mention_or_ambiguous_arm": "仅提及或无法确认实际用药", "negated_or_unclear": "否定或含义不明", "treatment_action_unconfirmed": "干预动作不符或未明", "duration_unconfirmed": "干预时长未确认", "comparator_unconfirmed": "对照未确认", "comparator_action_unconfirmed": "对照动作未确认", "comparator_duration_unconfirmed": "对照时长未确认", "not_single_agent": "未证实为单药", "unmatched_combination": "联合方案不符", "shared_background": "两臂共有背景治疗", "target_present_context_only": "仅背景中出现目标干预", "withdrawal_not_administration": "停药与给药不同", "forward": "正向比较", "reverse": "反向比较", "unknown": "方向未定", "other_comparator_combination": "对照组合不符"}[x]||x):String(x||"").replaceAll("_"," ");
    const interventionText=v=>semanticRow(v,zh)||[v.status==="not_required"?tr("本组不限定干预","No restriction"):v.eligible===true?tr('符合干预条件','Intervention eligible'):v.eligible===false?tr('未满足干预条件','Intervention not confirmed'):tr('未判','Not assessed'),ivName(v.reason),ivName(v.direction),v.observed].filter(Boolean).map(readable).join(' · ');
    const showIntervention=(group,g)=>{
      const v=g.pico_match?.intervention;if(!v)return;
      group.append(el('p',semanticSummary(v,zh)||(v.required?tr('要求明确干预依据','Positive intervention evidence required'):tr('本组未启用明确干预限制','No specific intervention restriction for this group'))));
      if(v.target)group.append(el('p',tr('拆组记录的干预或暴露 ','Recorded intervention or exposure ')+readable(v.target)));
      const n=v.own_before_budget?.length,cap=g.pico_match.limit;
      if(n!=null)group.append(el('p',tr('预算前自选 ','Selected before budget ')+n+(cap!=null?tr('，上限 ',' of ')+cap:'')+(v.required&&n<cap?tr('。不强行补足。',' . Unfilled slots are allowed.') : '')));
      const final=scope?.groups?.find(x=>x.id===g.id);
      if(Array.isArray(v.support_before_budget))group.append(el('p',tr('预算前独立核准支持 ','Additional support before budget ')+v.support_before_budget.length));
      if(final&&Array.isArray(final.support_ids)&&Array.isArray(final.self_ids)){
        group.append(el('p',tr('预算后自选 ','Retained selections ')+final.self_ids.length+tr('，独立核准支持 ',' · additional support ')+final.support_ids.length));
        if(final.support_ids.length){
          const section=details(tr('查看核准支持条目','View supporting items'));
          for(const id of final.support_ids)section.append(el('p',id));
          section.style.overflowWrap='anywhere';group.append(section);
        }
      }
      if(final)group.append(el('p',tr('预算后本组材料 ','Assigned after budget ')+final.count));
    };


    if (validation) {
      const names = {not_run:"Not run", passed:"Passed", failed:"Failed"};
      root.append(el("p", "Draft validation · " + (names[validation] || validation)));
    }
    if (extraction?.status === "partial") {
      const omitted = (extraction.omitted_groups || []).map(x => x.index).filter(x => x != null);
      root.append(el("p", [extraction.notice, omitted.length ? "Omitted groups: " + omitted.join(", ") : ""].filter(Boolean).join(" · ")));
    }
    if (data?.status === "failed") {
      root.append(el("p",tr("未完成的环节","Incomplete stage") + " · " + data.failure_stage)); return;
    }
    if (!data?.profile) return;
    const profile = data.profile.actual_profile;
    let profileLabel = profile || "Method not recorded";
    if (profile === "base") {
      profileLabel = tr("MedCPT 基线（综合分 S 排序）", "MedCPT baseline (S ranking)") + " · base";
    } else if (profile === "native_pico_a" && data.profile.selection === "implicit_native") {
      profileLabel = tr("原生 MedCPT 综合分 S（未指定算法）", "Native MedCPT S ranking (no method specified)") + " · native_pico_a";
    }
    root.append(el("p",[profileLabel, data.profile.version].filter(Boolean).join(" · ")));
    const prefix = data.snapshot_id ? data.snapshot_id + ":" : "";
    const localId = id => prefix && typeof id==="string" && id.startsWith(prefix) ? id.slice(prefix.length) : id;
    const sources = new Map();
    for (const paper of data.papers || []) {
      for (const item of paper.items || []) sources.set(localId(item.item_id),{paper,item});
    }
    const matchText=(m)=>{
      const describe=k=>({D:tr('直接匹配','direct'),I:tr('间接','indirect'),U:tr('信息不足','unknown'),X:tr('冲突','conflict'),NA:tr('不适用','not applicable')})[k]||k;
      const action=({swap_in:tr('换入','Replaced another item'),swap_out:tr('换出','Replaced'),unchanged:tr('未调换','Unchanged'),withheld:tr('未自选','Withheld'),citation_only:tr('仅核引','Citation check')})[m.action]||m.action;
      const parts=Object.entries(m.dimensions||{}).map(([k,v])=>k+' '+describe(v));
      const text=[tr('替换参考规则（不代表直接支持）','Replacement rule only, not a support verdict')+' · '+describe(m.status),parts.join(' / '),action,
        tr('原排名 → 选材顺位','Rank → selection position')+' '+(m.before_rank??'—')+' → '+(m.after_rank??'—'),
        m.partner&&tr('对应条目 ','Paired item ')+m.partner,
        m.packet_position?tr('全包位置 ','Packet position ')+m.packet_position:m.role==='not_sent'?tr('最终未入包','Outside final packet'):tr('包位置未记录','Packet position unavailable'),
        ({own:tr('本组自选','Selected here'),supplement:tr('原答补引','Supplement'),assigned:tr('归入本组','Assigned here'),outside_group:tr('仅其他组','Other group only')})[m.role],
        m.blocked, ...(m.reasons||[]).filter(x=>!/^\w+=\w+$/.test(x))];
      return text.filter(Boolean).join(' · ');
    };
    const showMatches=(group,g)=>{
      const m=g.pico_match;if(!m)return;
      if(!m.swap&&!m.strict){if(m.intervention)return;group.append(el('p',tr('本组关闭匹配调整','Matching adjustment off')));return;}
      group.append(el('p',m.version+' · '+tr('匹配规则调整选材，不改变原分和排名。变动条目对或限制数 ','Matching changes selection only. Replacements or restrictions ')+(m.changes||[]).length+tr('。补引及篇幅裁剪后，以最终材料包为准。','. Check the final packet after supplements and trimming.')));
      for(const c of m.changes||[]){
        const d=details(tr('查看变动','Inspect change')+' · '+(m.rows[c.out]?.before_rank??'—')+' ← '+(m.rows[c.in]?.before_rank??'—'));
        for(const k of [c.out,c.in])if(k&&m.rows[k]){const ref=sources.get(k),paper=ref?.paper;const p=el('p',[paper?.title,paper?.pmid&&'PMID '+paper.pmid,matchText(m.rows[k]),k].filter(Boolean).join(' · '));p.style.overflowWrap='anywhere';d.append(p);for(const q of ref?.item?.quotes||[])d.append(el('blockquote',q.quote));}
        group.append(d);
      }
    };

    const explain = (id, group, row) => {
      const found = sources.get(localId(id));
      const title = found?.paper?.title || row?.title || id;
      const trace = row?.score_trace;
      const verificationRank=trace?.rank_scope==="citation_verification";
      const detail = details((verificationRank?tr("仅核引 · 核引名次 ","Citation check only · citation rank ")+(trace.rank??"—")+" · ":trace?.rank != null ? "#" + trace.rank + " · " : row?.rank!=null ? "#"+row.rank+" · " : "") + title +
        (trace ? " · "+(verificationRank?tr("核引 S","Citation S"):trace.kind || tr("排序分","Ranking score"))+" "+number(trace.ranking_score) : ""));
      const origin=el("p",(found?.item?.item_id || id) + (row?.article_id ? " · "+row.article_id : ""));
      if(trace?.stage!=="citation_only" && !verificationRank)RetrievalReceipt.item(detail,row,zh,group);
      const pmid=String(found?.paper?.pmid || row?.pmid || "");
      if (/^[0-9]+$/.test(pmid)) {
        const paperLink=el("a","PMID "+pmid);paperLink.href="https://pubmed.ncbi.nlm.nih.gov/"+pmid+"/";
        paperLink.target="_blank";paperLink.rel="noopener noreferrer";origin.append(" · ",paperLink);
      }
      detail.append(origin);
      if (row) {
        if(trace){
          for(const line of trace.lines || []) detail.append(el("p",line));
          for(const [name,ch] of [[tr("向量通道","Dense"),trace.dense],[tr("词法通道","Lexical"),trace.lexical]]){
            if(!ch)continue;
            detail.append(el("small",name+" · "+(ch.status==="present" ? "#"+ch.rank+" · "+tr("原分","raw score")+" "+number(ch.raw_score):
              ch.status==="absent" ? tr("该通道未召回","Absent in this channel") : tr("该通道未留存","Channel not recorded"))+"　"));
          }
          if(trace.quality_detail){const q=details(tr("质量分分项","Quality components"));q.append(el("pre",JSON.stringify(trace.quality_detail,null,2)));detail.append(q);}
        }
        detail.append(el("p",["S","R","Rq","M","Q","A","T","P","rrf","pre_fusion_rank"].filter(k=>row[k]!=null)
          .map(k=>k+" = "+row[k]).join("  ·  ")));
        if (row.why) detail.append(el("p",row.why));
        if ("sent_to_b_in_group" in row) {
          const membership = row.sent_to_b_in_group;
          detail.append(el("p", "In this group's final answer packet · " +
            (membership == null ? "Not recorded" : membership ? "Yes" : "No")));
        }
        if (row.device_followup) {
          const d = row.device_followup;
          detail.append(el("p",tr("装置匹配 / 结局匹配 / 长期随访","Device / outcome / long follow-up")+
            " · "+[d.device_match,d.outcome_match,d.long_followup].map(v=>v?"✓":"—").join(" / ")+
            " · "+number(d.prior_rank)+" → "+number(row.rank)+" · "+(d.measured_followup||"")));
        }
      }
      for (const q of found?.item?.quotes || []) {
        const pages = [...new Set((q.locations || []).map(l=>l.page).filter(p=>p!=null))];
        detail.append(el("blockquote",q.quote),el("small",q.anchor_id+(pages.length ? " · "+tr("页","page")+" "+pages.join(", ") : "")));
      }
      const v=group?.pico_match?.intervention?.rows?.[localId(id)];
      if(v){const p=el('p',interventionText(v));p.style.overflowWrap='anywhere';detail.insertBefore(p,detail.children[1]||null);}
      if(scope?.verification_only?.some(x=>localId(x.item_id)===localId(id)))detail.insertBefore(el('p',tr('仅核查原答引文，未作为临床材料交给 B','Citation check only, withheld from B')),detail.children[1]||null);
      const m=group?.pico_match?.rows?.[localId(id)];
      if(m){const p=el('p',matchText(m));p.style.overflowWrap='anywhere';detail.insertBefore(p,detail.children[1]||null);}
      return detail;
    };
    for (const g of data.groups || []) {
      const pi = (data.picos || []).find(p=>p.id===g.id);
      const group=details(g.id+" · "+(pi?.question || tr("组内证据","Evidence in group")));showIntervention(group,g);showMatches(group,g);
      RetrievalReceipt.group(group,g,zh);
      const gate = g.jev || {};
      const ds=g.disease_scope;
      if(ds && !g.fusion_entry){
        const status=ds.applied?tr('先限定病种，再分路召回','Disease scope before retrieval')+' · '+ds.allowed+' / '+ds.eligible+' · '+(ds.requested||[]).join(', '):ds.enabled?tr('本组未识别病种，仍用全库','No disease identified in this group, used full library'):tr('先全库召回，再筛病种','Global retrieval before disease filtering');
        group.append(el('p',status));
        if(ds.applied){const d=details(tr('查看两路原全库名次','Original full-library channel ranks'));
          for(const key of ['dense','lexical']){const list=details(key==='dense'?tr('向量','Dense'):tr('词法','Lexical'));
            const refs=new Map([...(g.items||[]),...(g.excluded||[])].map(x=>[x.id,x.pmid]));
            const search=el('input'),rows=el('div');search.placeholder=tr('查 PMID 或条目编号','Search PMID or item ID');list.append(search,rows);
            const ordered=Object.entries(ds[key+'_global_rank']||{}).sort((a,b)=>a[1]-b[1]);
            search.oninput=()=>{rows.replaceChildren();ordered.forEach(([id,n],i)=>{
              const text=tr('本路','Channel')+' #'+(i+1)+' · '+tr('全库','Global')+' #'+n+(refs.get(id)?' · PMID '+refs.get(id):'')+' · '+id;
              if(text.toLowerCase().includes(search.value.trim().toLowerCase()))rows.append(el('p',text));
            })};search.oninput();
            d.append(list)}group.append(d)}
      }
      if(!g.fusion_entry)group.append(el("p","Jev · "+tr("筛前","Before")+" "+number(gate.before)+" · "+tr("保留","Kept")+" "+number(gate.after)+
        " · "+tr("剔除","Removed")+" "+number(gate.removed)+" · "+tr("未判定","Unknown")+" "+number(gate.unknown)+
        (gate.degraded ? " · "+tr("筛选服务降级","Filter degraded") : "")));
      group.append(el("p","S = wR·R + wQ·Q + wA·A + wT·T − P · "+JSON.stringify(g.score_weights || {})+
        (profile === "rrf" ? " · RRF = Σ 1/(60 + rank)" : "")));
      group.append(el("p",tr("R 为题目相关度，Q 为文献质量分量，A 为适用性分量，T 为时间分量，P 为来源惩罚。各组分数用于本次检索排序。","R represents relevance, Q the quality component, A applicability, T recency and P the source penalty.")));
      const sem=g.pico_match?.intervention;
      if(sem?.version==='intervention/jev-1'&&sem.review_ids?.length){
        const list=details(tr('仅供查阅 · 未用于本组回答','Review only · withheld from this group')+' ('+sem.review_ids.length+')');
        list.className='semantic-review';list.style.overflowWrap='anywhere';
        const query=el('input'),body=el('div'),more=el('button'),count=el('p');
        query.type='search';query.placeholder=tr('查 PMID、编号、干预或原因','Find PMID, ID, intervention or reason');
        query.setAttribute('aria-label',query.placeholder);query.style.maxWidth='100%';
        more.type='button';more.textContent=tr('继续显示','Show more');
        const index=new Map([...(g.citation_candidates||[]),...(g.items||[])].map(x=>[localId(x.id),x]));
        let limit=15;
        function draw(){
          const term=query.value.trim().toLowerCase(),items=sem.review_ids.filter(id=>{
            const row=index.get(localId(id)),v=sem.rows?.[id];
            return [id,row?.pmid,semanticRow(v,zh),JSON.stringify(v?.observed||{})].join(' ').toLowerCase().includes(term);
          });
          body.replaceChildren();count.textContent=Math.min(items.length,limit)+' / '+items.length;
          for(const id of items.slice(0,limit)){
            const row=index.get(localId(id));
            if(row)body.append(explain(id,g,row));
            else body.append(el('p',id+' · '+semanticRow(sem.rows?.[id],zh)+' · '+tr('未存本组排名','No group rank recorded')));
          }
          more.hidden=items.length<=limit;
        }
        list.ontoggle=()=>{if(list.open&&!body.childElementCount)draw()};
        query.oninput=()=>{limit=15;draw()};more.onclick=()=>{limit+=15;draw()};
        list.append(query,count,body,more);group.append(list);
      }

      const ids = new Set();
      group.append(el("h3",tr("送答材料（按材料包顺序）","Evidence in answer-packet order")));
      for (const [id, picked] of sources) {
        if (!(picked.item.picos || []).includes(g.id)) continue;
        ids.add(id);
        const row=(g.items || []).find(r=>localId(r.id)===id) || (g.supplemental || []).find(r=>localId(r.id)===id);
        const itemNode=explain(id,g,row);
        if (!row) itemNode.append(el("p",tr("此材料已送答，原记录未给出它在本组的排序分和名次。","This material reached the answer stage; no score or rank was recorded for it in this group.")));
        group.append(itemNode);
      }
      const all=details(tr("全部候选的组内名次和分数","All candidate ranks and scores")+" ("+(g.items||[]).length+")");
      all.addEventListener("toggle",()=>{if (!all.open || all.dataset.loaded) return; all.dataset.loaded="1";
        const rows=g.items||[];
        const more=el('button',tr('显示随后 40 条','Show next 40'));let start=0;
        const append=()=>{more.remove();const end=Math.min(start+40,rows.length);for(;start<end;start++)all.append(explain(rows[start].id,g,rows[start]));if(start<rows.length)all.append(more)};
        more.onclick=append;append();
      }); group.append(all); root.append(group);
      for(const [title,rows] of [[tr("排序前剔除或未评分","Excluded or unscored"),g.excluded],
                                [tr("A 引文核查与补引","A citation checks and supplements"),g.supplemental],
                                [tr("其他 A 引文核查候选","Other A citation candidates"),g.citation_candidates]]){
        if(!rows?.length)continue;const part=details(title+" ("+rows.length+")");
        part.addEventListener("toggle",()=>{if(!part.open || part.dataset.loaded)return;part.dataset.loaded="1";
          for(const r of rows)part.append(explain(r.id,g,r));});group.append(part);
      }
    }
    if (review.source_quotes?.length) {
      const quotes = details(tr("B 使用的逐字原句","Verbatim sources used by B"));
      for (const q of review.source_quotes) quotes.append(el("blockquote",q.quote),el("p","PMID "+q.pmid+" · "+q.item_id+" · "+q.anchor_id+
          " ["+q.anchor_start+","+q.anchor_end_exclusive+") · "+q.match));
      root.append(quotes);
    }
    const save=el("button",tr("保存到我的错题本","Save to my casebook"));
    save.type="button"; save.className="aw-ghost-button";
    save.addEventListener("click",()=>{
      const child=window.open(gateway+"/workflow/cases?capture=1","anchor_clinical_cases");
      if (!child) return;
      transfer={child,record:{query_id:response.query_id,question:response.question,raw_answer:response.raw_answer?.text,
        answer:review.b_clean,references:review.references,source_quotes:review.source_quotes,retrieval:data}};
    });root.append(save);
  }
  return {render};
})();
