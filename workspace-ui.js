(function () {
  "use strict";

  if (typeof window === "undefined" || typeof document === "undefined") return;

// Render the published record only. No numbering or verification decisions happen here.
const CitationTrail=(()=>{
 const arr=x=>Array.isArray(x)?x:[],num=x=>Number.isSafeInteger(x)&&x>0;
 const txt=x=>typeof x==='string'?x:'';
 const applied=r=>r?.completed===true&&['citation-lineage/1','citation-lineage/2'].includes(r.citation_lineage?.version)&&r.citation_lineage.status==='applied';
 const failed=r=>r?.completed===false||r?.citation_lineage?.status==='fallback';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function source(r,n,zh=true){
  const old=arr(r?.citation_lineage?.events).filter(e=>e?.b_n===n&&num(e.a_n)&&['review','retain'].includes(e.action));
  if(old.some(e=>e.original_entry===''))return zh?'原答有编号，未对应到书目。此处仅作占位，不能确认出处。':'A had a number but no matching entry was recorded. Placeholder only. Source unknown.';
  if(old.some(e=>e.identity_status==='ambiguous'))return zh?'原编号归属待核，请对照原答。':'Original source uncertain. Compare with A.';
  return zh?'沿用原引，修改后是否仍对应本句须另核。':'Carried forward from A. Check that it still applies to the revised sentence.'
 }
 function rows(r,zh=true){
  const t=(a,b)=>zh?a:b,actions={
   retain:t('沿用','Retained'),review:t('待复核','Review needed'),add:t('新增来源','Added source'),
   remove:t('移除此处引用','Removed here'),replace:t('更换来源','Replaced source')};
  const labels={
   selected_source:t('本次选入的来源','Source selected for this answer'),
   claim_deleted:t('对应主张已删除','The claim was removed'),
   confirmed_identity_error_or_retraction:t('记录确认原出处有误或论文已撤稿','Recorded source error or retraction'),
   original_association_only:t('系统沿用原编号','Original marker carried forward by the system'),
   identity_verified:t('文献身份已核对，主张仍须另核','Source identity checked. Claim support is separate.'),
   ambiguous:t('身份不唯一，请对照原答','Ambiguous identity. Check the original answer.'),
   original_only:t('仅有原答书目，未核准文献身份','Original bibliography only. Identity unconfirmed.'),
   wrong_source:t('原出处有误','Wrong source'),better_same_claim:t('同一主张有更合适的出处','More suitable source for the same claim')};
  const key=(map,x)=>Object.hasOwn(map,x)?map[x]:txt(x),none=t('未记录','Not recorded');
  if(!applied(r))return [];
  return arr(r.citation_lineage.events).filter(e=>e&&typeof e==='object').map(e=>{
   const a=num(e.a_n)?'A ['+e.a_n+']':'',b=num(e.b_n)?'B ['+e.b_n+']':'';
   const title=[key(actions,e.action)||t('待复核','Review needed'),[a,b].filter(Boolean).join(' → ')].filter(Boolean).join(' · ');
   const list=[],put=(k,v)=>{if(v)list.push([k,v])};
   put(t('涉及文字（略去引文标号）','Passage without citation numbers'),txt(e.claim).replace(/\[\s*\d+(?:\s*[,，–—-]\s*\d+)*\s*\]/g,'').trim());
   if(b&&r.citation_lineage.version==='citation-lineage/2'){
    const s=Array.from(txt(r.b_clean)),lo=e.context_start,m=e.marker_start,hi=e.marker_end,mark=s.slice(m,hi).join('');
    const ok=r.citation_lineage.offset_unit==='unicode_codepoint_half_open_b_clean'&&[lo,m,hi].every(Number.isSafeInteger)&&
      0<=lo&&lo<=m&&m<hi&&hi<=s.length&&s.slice(lo,hi).join('')===e.final_context&&
      /^\[\s*\d+(?:\s*[,，]\s*\d+)*\s*\]$/.test(mark)&&(mark.match(/\d+/g)||[]).map(Number).includes(e.b_n);
    put(t('净版原文（截至此编号）','Final passage through this marker'),ok?e.final_context:t('未能核对这处净版位置，请查看净版全文。','Could not verify this location. Consult the full text.'));
   }
   put(t('依据','Reason'),[key(labels,e.basis),key(labels,e.reason)].filter(Boolean).join(' · ')||none);
   if(a)put(a,txt(e.original_entry)||none);
   if(a)put(t('原来源','Original source'),e.original_entry===''?t('未对应到原书目','No matching original bibliography entry'):key(labels,e.identity_status)||none);
   const matches=b?arr(r.references).filter(q=>q?.n===e.b_n):[],ref=matches.length===1?matches[0]:null;
   const identity=txt(e.identity),pmid=String(ref?.pmid||'');
   const conflict=identity.startsWith('pmid:')&&pmid&&identity!=='pmid:'+pmid;
   if(b)put(b,!ref||conflict?t('未找到唯一且一致的终稿书目，请核对记录。','No unique matching final reference. Check the record.'):txt(ref.vancouver)||none);
   if(ref?.source==='a_original')put(t('状态','Status'),source(r,e.b_n,zh));
   if(e.action==='remove'&&!b)put(t('范围','Scope'),t('仅指本处。同篇论文在其他位置仍可能保留。','This occurrence only. The paper may still be cited elsewhere.'));
   for(const id of new Set(arr(e.anchor_ids).filter(v=>txt(v)))){
    const links=arr(r.citation_lineage.paper_quotes).filter(x=>x?.b_n===e.b_n&&x.anchor_id===id&&txt(x.item_id));
    const qs=ref&&!conflict?arr(r.source_quotes).filter(q=>q?.anchor_id===id&&links.some(x=>x.item_id===q.item_id)&&(!pmid||!q.pmid||String(q.pmid)===pmid)&&txt(q.quote)):[];
    if(qs.length!==1){put(t('定位','Location'),t('未对应到唯一的同篇引句，请查当次记录。','No unique quote for this source. Inspect the run record.'));continue}
    const q=qs[0];put(t('本处记录关联的引句','Quote linked in this record'),q.quote);
    const pages=[...new Set(arr(q.locations).map(l=>l?.page).filter(v=>/^[1-9]\d*$/.test(String(v))))];
    if(pages.length)put(t('页码','Page'),pages.join(', '));
   }
   return {title,list}
  })
 }
 function describe(r,zh){
  const t=(a,b)=>zh?a:b;
  if(failed(r))return t('本次退回原答，没有生效的 B 编号。','The original answer was returned. No B numbering took effect.');
  if(applied(r)&&r.citation_lineage.keep_original===false)return t('本次未启用原引用映射。沿用原文不表示已核实。','Original citation mapping was off. Unchanged text is not necessarily verified.');
  if(!applied(r))return t('无法核对本次编号映射，请以当次原稿为准。','This numbering map is unavailable. Consult the saved answer.');
  if(!arr(r.citation_lineage.events).some(e=>num(e?.a_n)))return t('未记录原答编号到终稿的对应。下列新增来源不能用于判断原引用保留率。','No mapping from original numbers was recorded. Added sources cannot measure citation retention.');
  return t('以下仅是记录中的编号对应。改文可能改变原意或引文位置，请对读原答和净版。','These are recorded number mappings only. Edits may change meaning or citation position. Compare A and B.')
 }
 function policyFields(r, zh) {
   const record = r?.correction_policies;
   if (!record || record.version !== 'english-answer-policies/1') return [];
   const t=(a,b)=>zh?a:b;
   const flags=record.enabled || {};
   const names=[
     ['keep_original_citations',t('原引用随对应主张保留','Original citations linked to their claims')],
     ['essential_edits',t('补充重要遗漏','Essential omissions')],
     ['quantity_guard',t('核对人数、事件与时限','Counts, events and time limits')],
     ['quote_relocation',t('同篇表格原句定位','Verbatim table-row location within a paper')]];
   const fields=names.map(([key,name])=>[name, flags[key]===true?t('开启','On'):flags[key]===false?t('关闭','Off'):t('未记录','Not recorded')]);
   if (typeof record.eligible === 'boolean') fields.push([t('本次适用性','Applicability'),record.eligible?t('英文回答，已取得结构化材料','English answer with structured evidence'):t('本次语言或取材条件不适用','Language or evidence requirements were not met')]);
   if (Number.isSafeInteger(record.b_call_count)) fields.push([t('实际 B 调用次数','Recorded B calls'),String(record.b_call_count)]);
   if (typeof record.completed === 'boolean') fields.push([t('交付结果','Outcome'),record.completed?t('已交付校正稿','Revised answer delivered'):t('退回原答','Original answer returned')]);
   return fields;
 }


 function relocated(r) {
   if (r?.completed !== true) return [];
   return arr(r.source_quotes).filter(q => q && typeof q.relocation === 'object' && q.relocation);
 }
 function recordedEdits(r, zh) {
   if (!applied(r)) return [];
   const t = (a,b) => zh ? a : b;
   const rules = {
     denominators:t('组别与分母','Groups and denominators'), participant_proportion:t('患者比例与事件数','Participant proportion and event count'),
     pooled_horizon:t('汇总分析的观察时间','Follow-up in the pooled analysis'), measurement_scope:t('实际测量的结局','Recorded measurement'),
     table_abstract:t('表格与摘要的差异','Table and abstract discrepancy'), requested_long_term_scope:t('问题要求的长期观察','Requested long-term follow-up'), null_interval_abstract_wording:t('摘要报告的统计不确定性','Statistical uncertainty in the abstract'), serious_counts_abstract_wording:t('摘要报告的严重不良事件数量','Serious adverse-event counts in the abstract')};
   return arr(r.citation_lineage.precision_edits).filter(e => ['english-evidence-precision/1','cited-abstract-precision/1'].includes(e?.version)).map(e => {
     const fields = [[t('调整内容','Change'), Object.hasOwn(rules,e.rule) ? rules[e.rule] : t('证据核对','Evidence check')]];
     for (const [key,label] of [['before',t('程序修订前','Before the rule ran')],['after',t('程序修订后','After the rule ran')],['pmid','PMID']]) {
       if (txt(e[key])) fields.push([label,e[key]]);
     }
     if(e.source_kind==='sent_paper_abstract'){
       for(const s of arr(e.field_sources)) {
         if(s?.pmid===e.pmid && Array.isArray(s.fields) && s.fields.length===1 && s.fields[0]==='abstract' && txt(s.text))
           fields.push([t('送入本次回答的论文摘要原文','Paper abstract excerpt sent for this answer'),s.text]);
       }
     }
     for (const q of arr(e.quote_rows)) {
       if (q && txt(q.quote)) fields.push([t('本次修订使用的原句','Quotation used for this edit'),q.quote]);
     }
     return fields;
   });
 }
 function evidenceSection(title, rows) {
   if (!rows.length) return '';
   return '<details style="margin:12px 0;overflow-wrap:anywhere;white-space:normal"><summary>'+title+' · '+rows.length+'</summary>'+rows.map(fields =>
     '<dl>'+fields.map(([k,v])=>'<dt><b>'+esc(k)+'</b></dt><dd style="margin:0 0 8px;white-space:pre-wrap">'+esc(v)+'</dd>').join('')+'</dl>').join('')+'</details>';
 }
 function relocationRows(r, zh) {
   const t = (a, b) => zh ? a : b;
   return relocated(r).map(q => {
     const x = q.relocation;
     const fields = [];
     const add = (label, value) => { if (value) fields.push([label, value]); };
     add('PMID', q.pmid && String(q.pmid));
     add(t('逐字原句','Verbatim quotation'), txt(q.quote));
     const pages = [...new Set(arr(q.locations).map(v => v?.page).filter(v => /^[1-9]\d*$/.test(String(v))))];
     add(t('页码','Page'), pages.join(', '));
     const same = x.version === 'same-paper-window/1' && txt(q.item_id) && q.item_id === x.window_item_id &&
       txt(q.anchor_id) && q.anchor_id === x.window_anchor_id && txt(x.effect_item_id) && x.effect_item_id === x.requested_item_id;
     if (!same) {
       add(t('归属','Attribution'), t('条目与原句位置未能按此记录核对，请查看当次材料。','The recorded item and quotation location could not be reconciled. Consult the saved evidence.'));
       return fields;
     }
     add(t('效应归属条目','Item reporting the effect'), x.effect_item_id);
     add(t('提供逐字原句的条目','Item containing the quoted row'), x.window_item_id);
     add(t('对应组','Question group'), arr(x.picos).filter(v => txt(v)).join(', '));
     add(t('结局','Outcome'), txt(x.outcome));
     add(t('时间点','Time point'), txt(x.timepoint));
     add(t('分析','Analysis'), txt(x.analysis));
     return fields;
   });
 }
 function relocationHtml(r, zh=true, rules=true) {
   const rows = relocationRows(r, zh);
   const title = zh ? '同篇论文中的效应归属与引句位置' : 'Effect attribution and quotation location within the paper';
   const policies=rules?policyFields(r,zh):[];
   return evidenceSection(title,rows)+(policies.length?evidenceSection(zh?'本次英文校正规则':'English correction rules for this run',[policies]):'')+evidenceSection(zh?'模型草稿后的程序修订':'Rule-based edits after the model draft',recordedEdits(r,zh));
 }
 function relocationMarkdown(r, zh=true) {
   const section=(title,rows)=>rows.length?'### '+title+'\n\n'+rows.map(fields=>block(fields.map(([k,v])=>k+' — '+v).join('\n'))).join('\n'):'';
   const policies=policyFields(r,zh);
   return [section(zh?'本次英文校正规则':'English correction rules for this run',policies.length?[policies]:[]),section(zh?'同篇论文中的效应归属与引句位置':'Effect attribution and quotation location within the paper',relocationRows(r,zh)),
           section(zh?'模型草稿后的程序修订':'Rule-based edits after the model draft',recordedEdits(r,zh))].filter(Boolean).join('\n\n');
 }


 function html(r,zh=true){
  if(!r?.citation_lineage)return '';
  const list=rows(r,zh);
  const title=zh?'原答引用与终稿编号':'Original citations and final numbering';
  return '<details class="citationTrail" style="margin:12px 0;padding:10px;border:1px solid #c5d6d6;border-radius:8px;overflow-wrap:anywhere;white-space:normal;text-align:left"><summary style="cursor:pointer;font-weight:600">'+title+(list.length?' · '+list.length:'')+'</summary><p>'+describe(r,zh)+'</p>'+list.map(({title,list})=>'<details style="padding:8px 0;border-top:1px solid #dbe5e5"><summary style="cursor:pointer">'+esc(title)+'</summary>'+list.map(([k,v])=>'<div style="margin:7px 0;white-space:pre-wrap"><strong>'+esc(k)+'</strong><br>'+esc(v)+'</div>').join('')+'</details>').join('')+'</details>'
 }
 const block=s=>String(s??'').replace(/\r\n?/g,'\n').split('\n').map(v=>'    '+v).join('\n')+'\n';
 function markdown(r,zh){
  if(!r?.citation_lineage){
   if(!policyFields(r,zh).length && !relocated(r).length)return '';
   const t=(a,b)=>zh?a:b;
   const saved=['## '+t('原回答 A','Original answer A'),block(r.a_text)];
   if(r.completed===true){
    saved.push('## '+t('净版 B','Final answer B'),block(r.b_clean),'## '+t('修订稿','Tracked version'),block(r.b_track));
    if(arr(r.references).length)saved.push('## '+t('终稿书目','Final references'),...r.references.map(x=>block('['+x.n+'] '+txt(x.vancouver))));
    if(arr(r.source_quotes).length)saved.push('## '+t('当次引句','Recorded quotations'),...r.source_quotes.map(q=>block([q.pmid?'PMID '+q.pmid:'',q.quote].filter(Boolean).join('\n'))));
    if(arr(r.cards).length)saved.push('## '+t('核对卡','Review cards'),...r.cards.map(c=>block([c.said,c.verified,c.why].filter(Boolean).join('\n'))));
   }else if(r.completed===false)saved.push(t('本次退回原答。','The original answer was returned.'),block(r.fallback_reason_en||r.fallback_reason||r.fallback_code));
   return saved.join('\n\n')+'\n';
  }
  const t=(a,b)=>zh?a:b;
  const out=['## '+t('原回答 A','Original answer A'),block(r.a_text)];
  if(applied(r)){
   out.push('## '+t('净版 B','Final answer B'),block(r.b_clean),'## '+t('修订稿','Tracked version'),block(r.b_track),'## '+t('终稿书目','Final references'));
   for(const q of arr(r.references))out.push(block('B ['+q.n+'] '+q.vancouver+(q.source==='a_original'?' · '+source(r,q.n,zh):'')));
  }
  out.push('## '+t('引用去向','Citation history'),describe(r,zh));
  if(failed(r))out.push(block(r.fallback_reason||r.fallback_reason_en||r.fallback_code||''));
  for(const row of rows(r,zh))out.push(block(row.title+'\n'+row.list.map(([k,v])=>k+' — '+v).join('\n')));
  if(applied(r)&&arr(r.source_quotes).length){
   out.push('## '+t('当次引句，未逐处绑定者仅供核对','Recorded quotations. Only explicit links identify a particular change.'));
   for(const q of r.source_quotes)out.push(block([q.pmid?'PMID '+q.pmid:'',q.quote].filter(Boolean).join('\n')));
  }
  if(applied(r)&&arr(r.cards).length){
   out.push('## '+t('核对卡（A 为原编号，方括号为 B 编号）','Review cards (A denotes original numbers, brackets denote B numbers)'));
   for(const q of r.cards)out.push(block([q.said,q.verified,q.why].filter(Boolean).join('\n')));
  }
  return out.join('\n\n')+'\n'
 }
 return {html,markdown,applied,failed,source,relocationHtml,relocationMarkdown,relocated,policyFields}
})();
  const Api = window.AnchorWorkspaceApi;
  const Adapter = window.AnchorWorkspaceAdapter;
  const State = window.AnchorWorkspaceState;
  const Exporter = window.AnchorWorkspaceExport;
  if (!Api || !Adapter || !State || !Exporter) return;
  // 三栏渲染器是**可选**依赖：它没加载上，页面就一直走原有的 A/B/C 面板，而不是整页罢工。
  const Review = window.AnchorReview || null;

  const PANEL_KEYS = ["raw", "corrected", "audit"];
  const AUDIT_TABS = ["corrections", "citations", "run-details"];
  const CORRECTION_CATEGORIES = [
    "all",
    "stale evidence",
    "wrong citation",
    "unsupported claim",
    "not verifiable",
    "contradicted claim",
    "numerical error",
    "missing context",
    "excessive certainty",
    "partial support",
    "wording calibration",
    "other",
  ];
  const STATUS_FILTERS = [
    "all",
    "supported",
    "partially_supported",
    "unsupported",
    "conflicting",
    "not_verifiable",
    "not_evaluated",
  ];
  const UI_LANGUAGE_STORAGE_KEY = "ANCHOR_UI_LANGUAGE";
  //: 推理模式开关记住的那一项。和上面一样放在模块作用域：``initWorkspace`` 在声明
  //: 位置之前就要读它（见 setReasoningMode 上面那段）。
  const REASONING_STORAGE_KEY = "ANCHOR_REASONING_MODE";
  const REASONING_ON = "on";
  const REASONING_OFF = "off";
  const LEGACY_ABOUT_LANGUAGE_STORAGE_KEY = "ANCHOR_ABOUT_LANGUAGE";
  const UI_LANGUAGES = new Set(["en", "zh"]);
  let currentUiLanguage = "en";

  const UI_TEXT = {
    en: {
      documentTitle: "AnchorAI | Evidence Verification Workspace",
      pageName: "Evidence Verification Workspace",
      brandSubtitle: "Evidence-grounded answer correction and audit",
      languageToggle: "Page language",
      aboutButton: "About AnchorAI",
      aboutEyebrow: "About AnchorAI",
      workspaceGuideEyebrow: "Workspace guide",
      whyEyebrow: "Why Anchor matters",
      moatsEyebrow: "The 3 Anchor moats",
      settings: "Settings",
      export: "Export",
      exportMarkdown: "Export Markdown report",
      exportJson: "Download audit JSON",
      copyKeyCorrections: "Copy key corrections",
      copyQueryId: "Copy query ID",
      copyRunDetails: "Copy run details",
      taskTitleIdle: "Live evidence verification",
      ready: "Ready",
      currentRun: "Current run",
      serverConfiguredModel: "Server-configured model",
      retrievalMethod: "Evidence search", medcptBaseline: "MedCPT baseline (S ranking)", picoChoice: "PICO extraction", picoDirect: "Direct", picoTyped: "By question type", picoMesh: "By MeSH category",
      scopeNote: "Anchor KB currently focuses on respiratory medicine; out-of-scope questions keep the uncorrected answer and are marked as insufficient evidence when Anchor cannot verify them.",
      medicalQuestion: "Medical question",
      questionPlaceholder: "Enter a medical question for Anchor verification",
      runVerification: "Run verification",
      runningVerification: "Running verification...",
      cancel: "Cancel",
      retry: "Retry",
      clear: "Clear",
      copyQuestion: "Copy question",
      verificationMethod: "Verification method",
      methodPipeline: "Pipeline: Raw answer, evidence search, claim extraction, claim check, correction.",
      methodScope: "KB scope: respiratory medicine, based on server-side Anchor KB readiness.",
      methodSchema: "Schema: AnchorChatResponse fields returned by the API; no private system prompt is exposed.",
      summaryAria: "Verification status and summary",
      pipelineAria: "Pipeline stages",
      frameworkAria: "Framework checks",
      clinicalImpactAria: "Clinical impact warning",
      keyCorrections: "Key corrections",
      workbenchAria: "Evidence verification workspace",
      workspacePanelsAria: "Workspace panels",
      panelTabRaw: "A Original",
      panelTabCorrected: "B Corrected",
      panelTabAudit: "C Audit",
      rawTitle: "Original",
      correctedTitle: "Corrected",
      auditTitle: "Audit",
      auditSubtitle: "Correction records, references and run details",
      copyRawAnswer: "Copy raw answer",
      copyCorrectedAnswer: "Copy corrected answer",
      kbGrounded: "KB-grounded",
      confidenceLower: "confidence",
      correctedModeAria: "Corrected answer display mode",
      // Flanking labels on a slider, not button captions -- the gallery uses
      // "Track"/"Clean" and the long forms pushed the panel title to an ellipsis.
      clean: "Clean",
      tracked: "Track",
      cleanAria: "Clean answer",
      trackedAria: "Show changes",
      downloadAuditJson: "Download audit JSON",
      auditTabsAria: "Audit tabs",
      corrections: "Corrections",
      citations: "Citations",
      runDetails: "Run details",
      categoryFilterAria: "Filter corrections by category",
      statusFilterAria: "Filter corrections by status",
      correctionSearchAria: "Search corrections",
      correctionSearchPlaceholder: "Search claim ID or text",
      citationFilterAria: "Filter citations",
      citationSearchAria: "Search citations",
      citationSearchPlaceholder: "Search PMID, DOI, title or claim ID",
      selectAll: "all",
      problematicOnly: "problematic only",
      usedByCorrection: "used by correction",
      "option.all": "all",
      "option.stale_evidence": "stale evidence",
      "option.wrong_citation": "wrong citation",
      "option.unsupported_claim": "unsupported claim",
      "option.not_verifiable": "not verifiable",
      "option.contradicted_claim": "contradicted claim",
      "option.numerical_error": "numerical error",
      "option.missing_context": "missing context",
      "option.excessive_certainty": "excessive certainty",
      "option.partial_support": "partial support",
      "option.wording_calibration": "wording calibration",
      "option.other": "other",
      "option.supported": "supported",
      "option.partially_supported": "partially_supported",
      "option.unsupported": "unsupported",
      "option.conflicting": "conflicting",
      "option.not_verifiable": "not_verifiable",
      "option.not_evaluated": "not_evaluated",
      "verification.supported": "supported",
      "verification.partially_supported": "partially_supported",
      "verification.unsupported": "unsupported",
      "verification.conflicting": "conflicting",
      "verification.not_verifiable": "not_verifiable",
      "verification.not_evaluated": "not_evaluated",
      "verification.verified": "verified",
      "verification.partial": "partial",
      "verification.wrong_paper": "wrong paper",
      "verification.unavailable": "unavailable",
      "verification.unverified": "unverified",
      "verification.uncorrected": "uncorrected",
      "evidence.sufficient": "sufficient",
      "evidence.partial": "partial",
      "evidence.insufficient": "insufficient",
      "evidence.unavailable": "unavailable",
      "severity.high": "high",
      "severity.medium": "medium",
      "severity.low": "low",
      "severity.info": "info",
      "dependency.database": "database",
      "dependency.retrieval": "retrieval",
      "dependency.llm": "LLM",
      "dependency.configuration": "configuration",
      "dependency_status.ok": "ok",
      "dependency_status.configured": "configured",
      "dependency_status.ready": "ready",
      "dependency_status.error": "error",
      "dependency_status.unavailable": "unavailable",
      "framework_status.passed": "Passed",
      "framework_status.warning": "Warning",
      "framework_status.failed": "Failed",
      "framework_status.not_evaluated": "Not evaluated",
      keyMeta: "{severity} severity | {claimId}",
      markerRetained: "retained",
      markerQualified: "qualified",
      markerRemoved: "not supported",
      markerConflicting: "conflicting",
      markerNotVerifiable: "not verifiable",
      markerOther: "changed",
      openInCitations: "Open in Citations",
      claimsTotal: "{count} claims",
      clearFilter: "Clear filter",
      noSupportingCitation: "No supporting citation was found for this claim.",
      previousClaim: "Previous claim",
      nextClaim: "Next claim",
      claimPosition: "Claim {index} of {total}",
      noClaimSelected: "No claim selected",
      claimNavAria: "Claim navigation",
      citationIncompleteIssue: "Citation metadata is incomplete in the API response.",
      boolTrue: "true",
      boolFalse: "false",
      expandAll: "Expand all",
      collapseAll: "Collapse all",
      closeSettings: "Close settings",
      apiBaseUrl: "API Base URL",
      save: "Save",
      restoreDefault: "Restore default",
      testConnection: "Test connection",
      readRawTitle: "Original",
      readCorrectedTitle: "Corrected",
      readAuditTitle: "Audit",
      evidenceRisk: "Evidence risk",
      clinicalConsequence: "Clinical consequence",
      verifiableCorrection: "Verifiable correction",
      structuredEvidenceKb: "Structured evidence KB",
      visibleCorrectionLayer: "Visible correction layer",
      auditableTrace: "Auditable trace",
      noFrameworkChecks: "No structured framework checks were returned by the API.",
      noRunCorrections: "No run yet.",
      noCorrectionReturned: "No correction records were returned for this run.",
      noCorrectionMatches: "No correction records match the current filters.",
      noCitationReturned: "No citation records were returned for this run.",
      noCitationMatches: "No citation records match the current filters.",
      noRunDetails: "Run details will appear after a response is returned.",
      noRawAnswer: "Raw answer has not been generated.",
      correctedPending: "Anchor-corrected answer will appear after the run finishes.",
      noEvidenceInKb: "Anchor KB holds no evidence on this",
      noTextReturned: "No text returned.",
      correctedReferences: "Corrected-version references ({count})",
      noAnchorCitations: "No Anchor citations returned.",
      noExternalLink: "No external link",
      observedStageEvents: "Observed stage events",
      noStageEvents: "No streaming stage events were observed.",
      noneReturned: "None returned.",
      connectionPrefix: "Connection: {status}",
      questionRequired: "Question must not be empty.",
      baseModelLabel: "Base model",
      baseModelNote: "The model choice applies to this answer only; Anchor verifies with its own configured model.",
      reasoningMode: "Reasoning mode",
      reasoningHint: "Slower when on (about 1.5 minutes); the correction may be more detailed.",
      pasteHere: "Paste answer",
      pasteModeNote: "Box A will use the answer you paste below. No model writes it, and the provenance is recorded as user-provided.",
      pasteHereCancel: "Cancel paste",
      pasteLabel: "Answer to verify",
      pastePlaceholder: "Paste an answer here and Anchor will verify it instead of generating one",
      pasteNote: "The question is still required: coverage gaps and the per-outcome evidence dossier are derived from the question, not from the answer.",
      pasteRequired: "Paste the answer you want verified, or switch back to generating one.",
      errorStreamUnavailable: "The streaming endpoint did not return an event stream, so this run was stopped. Retry; if it keeps failing, the API at this address does not serve /api/chat/stream.",
      requestFailed: "The request failed.",
      idle: "Idle",
      serverProcessing: "Server processing. Results will update as real stream events arrive.",
      completed: "Completed",
      failedFallback: "Request failed",
      verificationCompleted: "Verification completed.",
      reviewNoUsableEvidence: "No usable evidence. The original answer is shown.",
      reviewMissingGroups: "Review incomplete. Some question groups were omitted.",
      reviewStatusUnrecorded: "Verification status not recorded.",
      reviewCompletedPartialCoverage: "Coverage is partial. Unchanged claims and figures may remain unverified.",
      apiInvalid: "API Base URL must be a valid http or https URL.",
      apiSaved: "API Base URL saved. Existing run results were cleared.",
      apiDefaultRestored: "Default API Base URL restored.",
      questionCopied: "Question copied.",
      rawCopied: "Raw answer copied.",
      correctedCopied: "Corrected answer copied.",
      queryIdCopied: "Query ID copied.",
      runDetailsCopied: "Run details copied.",
      keyCorrectionsCopied: "Key corrections copied.",
      nothingToCopy: "Nothing to copy.",
      copyUnavailable: "Copy is unavailable in this browser.",
      runBeforeExport: "Run a question before exporting.",
      markdownExported: "Markdown report exported.",
      auditJsonExported: "Audit JSON exported.",
      noMaterialCorrection: "No material correction was required.",
      runForCorrections: "Run a question to see material corrections.",
      materialCorrectionFallback: "No material correction was required.",
      stageRaw: "Raw answer",
      stageRetrieval: "Evidence search",
      stageClaimRetrieval: "Per-claim evidence search",
      stageExtraction: "Claim extraction",
      stageVerification: "Claim check",
      stageCorrection: "Correction",
      statusPending: "Pending",
      statusRunning: "Running",
      statusCompleted: "Completed",
      statusFailed: "Failed",
      statusSkipped: "Skipped",
      connectionConnected: "Connected",
      connectionDegraded: "Degraded",
      connectionDisconnected: "Disconnected",
      connectionChecking: "Checking",
      metricEvidenceStatus: "Evidence status",
      metricConfidence: "Confidence",
      metricCitations: "Citations",
      metricTotalClaims: "Total claims",
      metricSupportedClaims: "Supported claims",
      metricCorrectedClaims: "Corrected claims",
      metricUnsupportedClaims: "Unsupported claims",
      metricNotVerifiableClaims: "Not verifiable",
      metricTotalLatency: "Total latency",
      statSupported: "Supported",
      statCorrected: "Corrected",
      statUnsupported: "Unsupported",
      correctionModelSaid: "Original claim",
      correctionVerified: "Verification result",
      correctionWhy: "Reason",
      correctionSupportedPortion: "Supported portion",
      correctionUnsupportedPortion: "Unsupported portion",
      correctionCorrectedWording: "Corrected wording",
      correctionNoSubClause: "The backend did not return sub-clause verification for this claim.",
      correctionSubclauses: "Clause-level verification",
      correctionReasonCode: "Reason code",
      reasonCode_evidence_supports_claim: "Evidence supports the claim",
      reasonCode_mixed_clause_support: "Some clauses are supported, others are not",
      reasonCode_exact_value_not_verified: "The exact figures were not verified",
      reasonCode_insufficient_topic_coverage: "Retrieved evidence does not cover this topic",
      reasonCode_query_not_understood: "The query could not be mapped to the knowledge base",
      reasonCode_no_relevant_evidence: "Relevant evidence was found and does not support this",
      reasonCode_evidence_contradicts_claim: "Evidence contradicts the claim",
      reasonCode_evidence_sources_conflict: "Sources disagree with each other",
      reasonCode_retrieval_unavailable: "Retrieval was unavailable for this claim",
      correctionNothingVerified: "No part of this claim could be verified from the available Anchor evidence.",
      correctionConflictingResult: "Anchor evidence conflicts with this claim; see Reason and the conflicting evidence below.",
      correctionNumbersNotVerified: "The exact numerical values could not be verified from the available Anchor evidence.",
      correctionPartialNumbers: "The available evidence supports the qualitative conclusion, but does not verify the exact effect sizes or p-value stated by the model.",
      correctionPartialGeneric: "The available evidence supports part of this claim. Anchor did not receive a sub-clause breakdown, so the supported part is not nominated here.",
      correctionEvidence: "Supporting evidence",
      correctionCitations: "Citation links",
      correctionStatus: "Verification status",
      citationEvidenceId: "Evidence ID",
      citationTitle: "Title",
      citationSource: "Source",
      citationAuthors: "Authors",
      citationYear: "Year",
      citationPmid: "PMID",
      citationDoi: "DOI",
      citationUsedBy: "Used by corrections",
      citationIssue: "Issue",
      openPmid: "Open PMID {pmid}",
      openDoi: "Open DOI",
      openSource: "Open source",
      runQueryId: "Query ID",
      runStartTime: "Start time",
      runEndTime: "End time",
      runTotalLatency: "Total latency",
      runProvider: "Provider",
      runModel: "Model",
      runEvidenceStatus: "Evidence status",
      runConfidence: "Confidence / calibration",
      runCorrectionPerformed: "Correction performed",
      runRawPreserved: "Raw answer preserved",
      runRetrievedEvidence: "Retrieved evidence count",
      runUsableEvidence: "Usable evidence count",
      warningsNotes: "Warnings / notes",
      viewRawResponse: "View raw response",
      // anchor_review 三栏的固定文案。两套取自历史 v39/v40（build_demo_v7.py 里的 bi() 对照）。
      reviewSectionAria: "Anchor review columns",
      reviewTitleA: "Original · {model}",
      reviewTitleAUnknownModel: "Original",
      reviewTitleAPasted: "Original · pasted answer",
      reviewNoteA: "LLM verbatim. Yellow highlight = claims Anchor flagged after verification (see Ⓒ).",
      reviewTitleB: "Corrected",
      reviewTitleC: "Audit",
      reviewTitleBHint: "Corrected against our evidence database (KB-grounded)",
      reviewRunLog: "Run record ↗",
      reviewRunLogHint: "Open this run's full record in the workflow system (retrieval, prompts, B's input and output). Needs the workflow login.",
      reviewTitleCHint: "Each change: what the model said → what the evidence says → why it was changed",
      reviewTrack: "Track",
      reviewClean: "Clean",
      reviewSwitchAria: "Switch between the tracked-changes view and the clean view",
      reviewCardsHeading: "🔴→✅→💡 Correction cards (said → verified → why)",
      reviewCitationsHeading: "🔎 Citation check vs PubMed",
      reviewCardSaid: "Model said: ",
      reviewCardVerified: "Verified: ",
      reviewCardWhy: "Why: ",
      reviewNoCards: "Anchor verified: nothing to correct; citations checked vs PubMed.",
      reviewCardsUnavailable: "The correction did not complete, so there are no correction cards. The citation check below is computed by Anchor and still applies.",
      reviewNoCitationChecks: "This answer carries no citation to check.",
      reviewReferences: "Corrected-version references ({count} · click)",
      reviewIncomplete: "Correction not completed",
      reviewIncompleteNoReason: "The server did not state a reason.",
      reviewSourceKb: "KB-grounded",
      reviewSourceVerified: "literature-verified",
      // Ⓐ 到了、final 还没到时 Ⓑ/Ⓒ 栏显示的占位与步骤。三步照提速约定的措辞。
      reviewPendingTitle: "Verifying…",
      reviewProgressStarting: "Starting the verification pipeline",
      reviewProgressWaitingA: "Waiting for A to finish (evidence search already running)",
      reviewProgressRetrieval: "Searching evidence",
      reviewProgressCitations: "Checking citations",
      reviewProgressCorrection: "Applying corrections",
      reviewStreamingAria: "The raw answer is still being written",
      reviewWaitingA: "Waiting for the model to start writing…",
      // 超过上限的那一栏在栏内滚动。Mac 的悬浮滚动条平时不显示，所以得说一句。
      reviewScrollMore: "↓ Scroll for more",
    },
    zh: {
      documentTitle: "AnchorAI | 证据核验工作台",
      pageName: "证据核验工作台",
      brandSubtitle: "基于证据的回答校正与审计",
      languageToggle: "页面语言",
      aboutButton: "关于 AnchorAI",
      aboutEyebrow: "关于 AnchorAI",
      workspaceGuideEyebrow: "工作台指南",
      whyEyebrow: "为什么 Anchor 重要",
      moatsEyebrow: "Anchor 的 3 大差异化",
      settings: "设置",
      export: "导出",
      exportMarkdown: "导出 Markdown 报告",
      exportJson: "下载审计 JSON",
      copyKeyCorrections: "复制关键校正",
      copyQueryId: "复制 Query ID",
      copyRunDetails: "复制运行详情",
      taskTitleIdle: "实时证据核验",
      ready: "就绪",
      currentRun: "当前运行",
      serverConfiguredModel: "服务端配置模型",
      retrievalMethod: "证据检索", medcptBaseline: "MedCPT 基线（综合分 S 排序）", picoChoice: "PICO 拆题", picoDirect: "直接拆题", picoTyped: "按临床题型", picoMesh: "按 MeSH 类目",
      scopeNote: "Anchor KB 当前主要覆盖呼吸医学；超出范围的问题会保留未校正回答，并在 Anchor 无法核验时标记为证据不足。",
      medicalQuestion: "医学问题",
      questionPlaceholder: "输入需要 Anchor 核验的医学问题",
      runVerification: "运行核验",
      runningVerification: "正在核验...",
      cancel: "取消",
      retry: "重试",
      clear: "清空",
      copyQuestion: "复制问题",
      verificationMethod: "核验方法",
      methodPipeline: "流程：原始回答、证据检索、claim 抽取、claim 核验、校正。",
      methodScope: "知识库范围：呼吸医学，基于服务端 Anchor KB ready 状态。",
      methodSchema: "响应结构：API 返回的 AnchorChatResponse 字段；前端不暴露私有 system prompt。",
      summaryAria: "核验状态与摘要",
      pipelineAria: "流程阶段",
      frameworkAria: "框架检查",
      clinicalImpactAria: "临床影响警示",
      keyCorrections: "关键校正",
      workbenchAria: "证据核验工作台",
      workspacePanelsAria: "工作台面板",
      panelTabRaw: "A 原回答",
      panelTabCorrected: "B 矫正后",
      panelTabAudit: "C 审核",
      rawTitle: "原回答",
      correctedTitle: "矫正后",
      auditTitle: "审核",
      auditSubtitle: "校正记录、参考文献和运行详情",
      copyRawAnswer: "复制原始回答",
      copyCorrectedAnswer: "复制校正回答",
      kbGrounded: "KB 接地",
      confidenceLower: "置信度",
      correctedModeAria: "校正回答显示模式",
      clean: "干净",
      tracked: "修订",
      cleanAria: "干净版本",
      trackedAria: "显示修改",
      downloadAuditJson: "下载审计 JSON",
      auditTabsAria: "审计标签",
      corrections: "校正",
      citations: "引用",
      runDetails: "运行详情",
      categoryFilterAria: "按类别筛选校正",
      statusFilterAria: "按状态筛选校正",
      correctionSearchAria: "搜索校正",
      correctionSearchPlaceholder: "搜索 claim ID 或文本",
      citationFilterAria: "筛选引用",
      citationSearchAria: "搜索引用",
      citationSearchPlaceholder: "搜索 PMID、DOI、标题或 claim ID",
      selectAll: "全部",
      problematicOnly: "只看有问题",
      usedByCorrection: "校正版使用",
      "option.all": "全部",
      "option.stale_evidence": "过时证据",
      "option.wrong_citation": "错误引用",
      "option.unsupported_claim": "无证据支持 claim",
      "option.not_verifiable": "无法核验",
      "option.contradicted_claim": "被证据反驳 claim",
      "option.numerical_error": "数值错误",
      "option.missing_context": "缺少上下文",
      "option.excessive_certainty": "过度确定",
      "option.partial_support": "部分支持",
      "option.wording_calibration": "措辞校准",
      "option.other": "其他",
      "option.supported": "已支持",
      "option.partially_supported": "部分支持",
      "option.unsupported": "不支持",
      "option.conflicting": "冲突",
      "option.not_verifiable": "无法核验",
      "option.not_evaluated": "未评估",
      "verification.supported": "已支持",
      "verification.partially_supported": "部分支持",
      "verification.unsupported": "不支持",
      "verification.conflicting": "冲突",
      "verification.not_verifiable": "无法核验",
      "verification.not_evaluated": "未评估",
      "verification.verified": "已核验",
      "verification.partial": "部分核验",
      "verification.wrong_paper": "文献不匹配",
      "verification.unavailable": "不可用",
      "verification.unverified": "未核验",
      "verification.uncorrected": "未校正",
      "evidence.sufficient": "证据充分",
      "evidence.partial": "部分证据",
      "evidence.insufficient": "证据不足",
      "evidence.unavailable": "证据不可用",
      "severity.high": "高",
      "severity.medium": "中",
      "severity.low": "低",
      "severity.info": "信息",
      "dependency.database": "数据库",
      "dependency.retrieval": "检索",
      "dependency.llm": "LLM",
      "dependency.configuration": "配置",
      "dependency_status.ok": "正常",
      "dependency_status.configured": "已配置",
      "dependency_status.ready": "就绪",
      "dependency_status.error": "错误",
      "dependency_status.unavailable": "不可用",
      "framework_status.passed": "通过",
      "framework_status.warning": "警告",
      "framework_status.failed": "失败",
      "framework_status.not_evaluated": "未评估",
      keyMeta: "{severity}严重程度 | {claimId}",
      markerRetained: "保留",
      markerQualified: "已弱化",
      markerRemoved: "不被支持",
      markerConflicting: "证据冲突",
      markerNotVerifiable: "无法核验",
      markerOther: "已修改",
      openInCitations: "在 Citations 中打开",
      claimsTotal: "共 {count} 条 claim",
      clearFilter: "清除筛选",
      noSupportingCitation: "该 claim 没有找到支持它的 citation。",
      previousClaim: "上一条 claim",
      nextClaim: "下一条 claim",
      claimPosition: "第 {index} 条 / 共 {total} 条",
      noClaimSelected: "未选中 claim",
      claimNavAria: "Claim 导航",
      citationIncompleteIssue: "API 响应中的 citation 元数据不完整。",
      boolTrue: "是",
      boolFalse: "否",
      expandAll: "全部展开",
      collapseAll: "全部折叠",
      closeSettings: "关闭设置",
      apiBaseUrl: "API Base URL",
      save: "保存",
      restoreDefault: "恢复默认",
      testConnection: "测试连接",
      readRawTitle: "原回答",
      readCorrectedTitle: "矫正后",
      readAuditTitle: "审核",
      evidenceRisk: "证据风险",
      clinicalConsequence: "临床影响",
      verifiableCorrection: "可核验校正",
      structuredEvidenceKb: "结构化证据知识库",
      visibleCorrectionLayer: "可视化校正层",
      auditableTrace: "可审计追溯",
      noFrameworkChecks: "API 未返回结构化框架检查。",
      noRunCorrections: "尚未运行。",
      noCorrectionReturned: "本次运行未返回校正记录。",
      noCorrectionMatches: "没有校正记录匹配当前筛选条件。",
      noCitationReturned: "本次运行未返回引用记录。",
      noCitationMatches: "没有引用记录匹配当前筛选条件。",
      noRunDetails: "响应返回后会显示运行详情。",
      noRawAnswer: "尚未生成原始回答。",
      correctedPending: "运行完成后会显示 Anchor 校正回答。",
      noEvidenceInKb: "Anchor 知识库中没有相关证据",
      noTextReturned: "未返回文本。",
      correctedReferences: "校正版参考文献（{count}）",
      noAnchorCitations: "未返回 Anchor citation。",
      noExternalLink: "无外部链接",
      observedStageEvents: "观察到的阶段事件",
      noStageEvents: "未观察到 streaming 阶段事件。",
      noneReturned: "未返回。",
      connectionPrefix: "连接：{status}",
      questionRequired: "问题不能为空。",
      baseModelLabel: "基座模型",
      baseModelNote: "这个选择只决定 A 框由哪个模型生成；Anchor 的核验始终用它自己配置的模型。",
      reasoningMode: "推理模式",
      reasoningHint: "开启后更慢（约 1.5 分钟），矫正可能更细。",
      pasteHere: "粘贴答案",
      pasteModeNote: "A 框将直接使用你贴在下面的答案，不由任何模型生成；出处会如实记成「用户提供」。",
      pasteHereCancel: "取消粘贴",
      pasteLabel: "待校正的答案",
      pastePlaceholder: "把一段答案贴在这里，Anchor 将直接校正它，而不再生成",
      pasteNote: "问题仍然必填：覆盖缺口与逐结局证据底稿都是从问题算出来的，不是从答案算的。",
      pasteRequired: "请贴上要校正的答案，或改回由模型生成。",
      errorStreamUnavailable: "流式接口没有返回事件流，这一次核验没有开始。请重试；如果一直这样，说明这个地址的 API 没有提供 /api/chat/stream。",
      requestFailed: "请求失败。",
      idle: "空闲",
      serverProcessing: "服务端处理中。结果会随真实 stream 事件更新。",
      completed: "已完成",
      failedFallback: "请求失败",
      verificationCompleted: "核验完成。",
      apiInvalid: "API Base URL 必须是有效的 http 或 https URL。",
      apiSaved: "API Base URL 已保存，已有运行结果已清理。",
      apiDefaultRestored: "已恢复默认 API Base URL。",
      questionCopied: "问题已复制。",
      rawCopied: "原始回答已复制。",
      correctedCopied: "校正回答已复制。",
      queryIdCopied: "Query ID 已复制。",
      runDetailsCopied: "运行详情已复制。",
      keyCorrectionsCopied: "关键校正已复制。",
      nothingToCopy: "没有可复制内容。",
      copyUnavailable: "当前浏览器不可用复制功能。",
      runBeforeExport: "请先运行一个问题再导出。",
      markdownExported: "Markdown 报告已导出。",
      auditJsonExported: "审计 JSON 已导出。",
      noMaterialCorrection: "无需实质性校正。",
      runForCorrections: "运行问题后查看实质性校正。",
      materialCorrectionFallback: "无需实质性校正。",
      stageRaw: "原始回答",
      stageRetrieval: "证据检索",
      stageClaimRetrieval: "Claim 级证据检索",
      stageExtraction: "Claim 抽取",
      stageVerification: "Claim 核验",
      stageCorrection: "校正",
      statusPending: "待处理",
      statusRunning: "运行中",
      statusCompleted: "已完成",
      statusFailed: "失败",
      statusSkipped: "已跳过",
      connectionConnected: "已连接",
      connectionDegraded: "部分可用",
      connectionDisconnected: "未连接",
      connectionChecking: "检查中",
      metricEvidenceStatus: "证据状态",
      metricConfidence: "置信度",
      metricCitations: "引用数",
      metricTotalClaims: "Claim 总数",
      metricSupportedClaims: "已支持 claims",
      metricCorrectedClaims: "已校正 claims",
      metricUnsupportedClaims: "不支持 claims",
      metricNotVerifiableClaims: "无法核验",
      metricTotalLatency: "总耗时",
      statSupported: "已支持",
      statCorrected: "已校正",
      statUnsupported: "不支持",
      correctionModelSaid: "原始 claim",
      correctionVerified: "核验结论",
      correctionWhy: "原因",
      correctionSupportedPortion: "被支持的部分",
      correctionUnsupportedPortion: "不被支持的部分",
      correctionCorrectedWording: "校正后表述",
      correctionNoSubClause: "后端未提供该 claim 的子句级验证结果。",
      correctionSubclauses: "子句级核验",
      correctionReasonCode: "原因代码",
      reasonCode_evidence_supports_claim: "证据支持该表述",
      reasonCode_mixed_clause_support: "部分子句获得支持，其余未获支持",
      reasonCode_exact_value_not_verified: "具体数值未获核实",
      reasonCode_insufficient_topic_coverage: "检索到的证据未覆盖该主题",
      reasonCode_query_not_understood: "无法将该问题映射到知识库词表",
      reasonCode_no_relevant_evidence: "已检索到相关证据，但不支持该表述",
      reasonCode_evidence_contradicts_claim: "证据与该表述相矛盾",
      reasonCode_evidence_sources_conflict: "不同来源之间存在冲突",
      reasonCode_retrieval_unavailable: "该 claim 的检索不可用",
      correctionNothingVerified: "该表述没有任何部分能被 Anchor 现有证据核验。",
      correctionConflictingResult: "Anchor 证据与该表述冲突；详见下方原因与冲突证据。",
      correctionNumbersNotVerified: "Anchor 现有证据无法核验其中的具体数值。",
      correctionPartialNumbers: "现有证据支持其定性结论，但不能核验模型给出的具体效应量或 P 值。",
      correctionPartialGeneric: "现有证据支持该表述的一部分。后端未返回子句级拆分，因此此处不指认具体是哪一部分。",
      correctionEvidence: "支持证据",
      correctionCitations: "Citation 链接",
      correctionStatus: "核验状态",
      citationEvidenceId: "Evidence ID",
      citationTitle: "标题",
      citationSource: "来源",
      citationAuthors: "作者",
      citationYear: "年份",
      citationPmid: "PMID",
      citationDoi: "DOI",
      citationUsedBy: "用于哪些校正",
      citationIssue: "问题说明",
      openPmid: "打开 PMID {pmid}",
      openDoi: "打开 DOI",
      openSource: "打开来源",
      runQueryId: "Query ID",
      runStartTime: "开始时间",
      runEndTime: "结束时间",
      runTotalLatency: "总耗时",
      runProvider: "Provider",
      runModel: "模型",
      runEvidenceStatus: "证据状态",
      runConfidence: "置信度 / 校准",
      runCorrectionPerformed: "是否执行校正",
      runRawPreserved: "是否保留原始回答",
      runRetrievedEvidence: "检索证据数",
      runUsableEvidence: "可用证据数",
      warningsNotes: "警告 / 备注",
      viewRawResponse: "查看原始响应",
      reviewSectionAria: "Anchor 校正三栏",
      reviewTitleA: "原回答 · {model}",
      reviewTitleAUnknownModel: "原回答",
      reviewTitleAPasted: "原回答 · 粘贴的答案",
      reviewNoteA: "LLM 逐字原文。黄色高亮 = Anchor 在 Ⓒ 栏核验后标出的可疑主张。",
      reviewTitleB: "矫正后",
      reviewTitleC: "审核",
      reviewTitleBHint: "按我们的证据库矫正（KB 锚定）",
      reviewRunLog: "运行记录 ↗",
      reviewRunLogHint: "在工作流系统里打开这次运行的完整记录（检索、提示词、B 的输入和输出），需要登录工作流。",
      reviewTitleCHint: "每处修改：模型说了什么 → 证据怎么说 → 为什么改",
      reviewTrack: "修订",
      reviewClean: "净版",
      reviewSwitchAria: "在修订视图与净版之间切换",
      reviewCardsHeading: "🔴→✅→💡 校正卡（模型说 → 核验真相 → 为什么）",
      reviewCitationsHeading: "🔎 引用核验 · 逐条对照 PubMed",
      reviewCardSaid: "模型说：",
      reviewCardVerified: "核验真相：",
      reviewCardWhy: "为什么：",
      reviewNoCards: "Anchor 核验：本答案无需校正，引用经 PubMed 核验。",
      reviewCardsUnavailable: "校正未完成，因此没有校正卡。下方的引用核验由 Anchor 程序算出，仍然有效。",
      reviewNoCitationChecks: "本答案没有可核验的引用。",
      reviewReferences: "校正版引用（{count} 条 · 点击展开）",
      reviewIncomplete: "校正未完成",
      reviewIncompleteNoReason: "后端未给出原因。",
      reviewSourceKb: "KB 锚定",
      reviewSourceVerified: "文献核验",
      reviewPendingTitle: "正在核验…",
      reviewProgressStarting: "正在启动核验流程",
      reviewProgressWaitingA: "等 A 写完（证据检索已在后台同时开始）",
      reviewProgressRetrieval: "正在检索证据",
      reviewProgressCitations: "正在核验引用",
      reviewProgressCorrection: "正在矫正",
      reviewStreamingAria: "原始回答还在生成",
      reviewWaitingA: "等待模型开始输出…",
      reviewScrollMore: "↓ 向下滚动查看更多",
    },
  };

  document.addEventListener("DOMContentLoaded", initWorkspace);

  function initWorkspace() {
    const root = document.getElementById("anchor-workspace");
    if (!root) return;

    const refs = collectRefs(root);
    let state = State.createInitialState();
    let activeController = null;
    let activeTimeout = null;
    let userCancelled = false;
    let lastQuestion = "";
    let lastRequest = null;
    let apiBase = initialApiBase();
    let connection = { status: "checking", health: null, ready: null, dependencies: {}, error: null };
    let correctionCategory = "all";
    let correctionStatus = "all";
    let correctionSearch = "";
    let citationFilter = "all";
    let citationSearch = "";
    const pasteHome = { parent: null, next: null };
    // 和 pasteHome 同理，这两个也必须在这里声明：initWorkspace 顶部就会调用
    // rememberPanelToolsHome()/renderAll()，而 let/const 不像函数声明那样提升。
    const panelToolsHome = { parent: null, next: null };
    let reviewActive = false;
    // 三栏已经摆出来、但 Ⓑ/Ⓒ 还在占位（A 到了、final 没到）。等高内滚在这个状态下
    // 要让开：对到最短那栏就是把正在长出来的 Ⓐ 关进一个 460px 的框里滚。
    let reviewPending = false;

    refs.apiBaseInput.value = apiBase;
    // 必须在任何一次 setPasteMode 之前记下粘贴区的原位，否则关闭粘贴时它搬不回去。
    rememberPasteHome();
    // 同理：三栏模式会把 A 框栏头那排控件搬进提问卡片，原位要先记下来。
    rememberPanelToolsHome();
    // 默认**关**。记住的那个值只在明确是 "on" 时才算开，所以 localStorage 里一个坏值
    // 或者旧值的结果是「关」，不是「悄悄替用户开了推理」。
    setReasoningMode(storedReasoningChoice() === REASONING_ON);
    initUiLanguage();
    bindEvents();
    renderAll();
    checkConnection();
    // 清单由后端给，所以要等一次网络。拿不到就把下拉栏收起来，页面照常可用。
    loadModelCatalog();

    function bindEvents() {
      refs.form.addEventListener("submit", (event) => {
        event.preventDefault();
        submitCurrentQuestion();
      });

      refs.questionInput.addEventListener("keydown", (event) => {
        if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
          event.preventDefault();
          submitCurrentQuestion();
        }
      });

      refs.questionInput.addEventListener("input", renderRunControls);
      refs.modelSelect.addEventListener("change", rememberModelChoice);
      refs.reasoningSwitch.addEventListener("click", () => setReasoningMode(!reasoningOn()));
      // 粘贴模式唯一的入口。它住在 A 框栏头，但三栏模式下会被搬到提问卡片那一排，
      // 两处的粘贴区落点也不一样（见 movePasteInto），所以展开后把粘贴区带进视野：
      // 否则在按钮原地等着的人会以为什么都没发生。
      refs.pasteHere.addEventListener("click", () => {
        togglePasteMode();
        if (pasteModeOn()) {
          refs.pasteWrap.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      });
      refs.clearButton.addEventListener("click", clearCurrentRun);
      refs.copyQuestionButton.addEventListener("click", () => copyValue(refs.questionInput.value, t("questionCopied")));
      refs.retryButton.addEventListener("click", () => {
        if (lastQuestion) refs.questionInput.value = lastQuestion;
        const retry = state.retryReview && lastRequest
          ? { ...lastRequest, rawAnswer: state.response?.raw_answer?.text || lastRequest.rawAnswer }
          : null;
        submitCurrentQuestion(retry);
      });
      refs.cancelButton.addEventListener("click", cancelCurrentRun);

      refs.aboutButton.addEventListener("click", scrollToAbout);
      refs.langButtons.forEach((button) => {
        button.addEventListener("click", () => setUiLanguage(button.dataset.uiLang));
      });
      refs.readGuideCards.forEach((card) => {
        card.addEventListener("click", () => scrollToWorkspacePanel(card.dataset.readPanel));
      });

      refs.settingsButton.addEventListener("click", openSettings);
      refs.settingsCloseButton.addEventListener("click", closeSettings);
      refs.settingsBackdrop.addEventListener("click", closeSettings);
      refs.saveApiButton.addEventListener("click", saveApiBase);
      refs.resetApiButton.addEventListener("click", resetApiBase);
      refs.testConnectionButton.addEventListener("click", checkConnection);

      refs.exportButton.addEventListener("click", () => {
        const expanded = refs.exportMenu.hidden;
        refs.exportMenu.hidden = !expanded;
        refs.exportButton.setAttribute("aria-expanded", expanded ? "true" : "false");
      });
      document.addEventListener("click", (event) => {
        if (!refs.exportWrap.contains(event.target)) {
          refs.exportMenu.hidden = true;
          refs.exportButton.setAttribute("aria-expanded", "false");
        }
      });

      refs.copyRawButton.addEventListener("click", () => copyCurrent("raw"));
      refs.copyCorrectedButton.addEventListener("click", () => copyCurrent("corrected"));
      refs.copyKeyCorrectionsButton.addEventListener("click", () => copyCurrent("keyCorrections"));
      refs.copyQueryIdButton.addEventListener("click", () => copyCurrent("queryId"));
      refs.copyRunDetailsButton.addEventListener("click", () => copyCurrent("runDetails"));
      refs.copyQueryIdPanelButton.addEventListener("click", () => copyCurrent("queryId"));
      refs.copyRunDetailsPanelButton.addEventListener("click", () => copyCurrent("runDetails"));
      refs.exportMarkdownButton.addEventListener("click", exportMarkdown);
      refs.exportJsonButton.addEventListener("click", exportJson);
      refs.downloadAuditJsonButton.addEventListener("click", exportJson);

      refs.correctedModeButtons.forEach((button) => {
        button.addEventListener("click", () => {
          state = State.setCorrectedMode(state, button.dataset.mode);
          renderCorrectedPanel();
        });
      });

      // The knob between the two labels reads as the control -- people aim at a
      // switch, not at the word beside it -- so clicking it flips to whichever
      // mode is not current. The labels stay the focusable controls.
      if (refs.correctedModeSwitch) {
        refs.correctedModeSwitch.addEventListener("click", () => {
          const next = state.correctedMode === "tracked" ? "clean" : "tracked";
          state = State.setCorrectedMode(state, next);
          renderCorrectedPanel();
        });
      }

      // 历史 v7Slide：滑块只切 Ⓑ 栏的 track/clean，不碰工作台原来的 clean/tracked 状态——
      // 两套视图各管自己的那一份，混用会让其中一个的按钮和内容对不上。
      refs.reviewSwitch.addEventListener("change", applyReviewView);

      // 栏内滚到底时「向下滚动查看更多」要消失，不然它会一直指着已经没有内容的下方。
      refs.reviewColumnBodies.forEach((body) => {
        body.addEventListener("scroll", () => updateReviewScrollHint(body), { passive: true });
      });

      // 历史是 resize 防抖 150ms；等高是按视口高算的，窗口一变就得重算。
      let resizeTimer = null;
      window.addEventListener("resize", () => {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(equalizeReviewColumns, 150);
      });
      // 网页字体加载完会让文字重新折行、栏变高：那时再对齐一次。
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => equalizeReviewColumns()).catch(() => {});
      }

      refs.panelTabs.forEach((button) => {
        button.addEventListener("click", () => {
          state = State.setActivePanel(state, button.dataset.panel);
          renderResponsivePanels();
        });
      });

      refs.auditTabs.forEach((button) => {
        button.addEventListener("click", () => {
          state = State.setAuditTab(state, button.dataset.auditTab);
          renderAuditTabs();
        });
      });

      refs.expandAllCorrections.addEventListener("click", () => setCorrectionCardsOpen(true));
      refs.collapseAllCorrections.addEventListener("click", () => setCorrectionCardsOpen(false));
      refs.prevClaimButton.addEventListener("click", () => stepClaim(-1));
      refs.nextClaimButton.addEventListener("click", () => stepClaim(1));

      // Keyboard walking of the claim list. Alt is required so the shortcut cannot
      // steal plain arrow keys from the textarea, the selects or the scroll panels.
      root.addEventListener("keydown", (event) => {
        if (!event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
          event.preventDefault();
          stepClaim(-1);
        } else if (event.key === "ArrowRight" || event.key === "ArrowDown") {
          event.preventDefault();
          stepClaim(1);
        }
      });
      refs.correctionCategoryFilter.addEventListener("change", () => {
        correctionCategory = refs.correctionCategoryFilter.value;
        renderCorrectionsTab();
      });
      refs.correctionStatusFilter.addEventListener("change", () => {
        correctionStatus = refs.correctionStatusFilter.value;
        renderCorrectionsTab();
      });
      refs.correctionSearch.addEventListener("input", () => {
        correctionSearch = refs.correctionSearch.value.trim().toLowerCase();
        renderCorrectionsTab();
      });
      refs.citationFilter.addEventListener("change", () => {
        citationFilter = refs.citationFilter.value;
        renderCitationsTab();
      });
      refs.citationSearch.addEventListener("input", () => {
        citationSearch = refs.citationSearch.value.trim().toLowerCase();
        renderCitationsTab();
      });
    }

    function initUiLanguage() {
      setUiLanguage(initialUiLanguage(), { persist: false, render: false });
    }

    function initialUiLanguage() {
      const storedLanguage = safeLocalStorageGet(UI_LANGUAGE_STORAGE_KEY) ||
        safeLocalStorageGet(LEGACY_ABOUT_LANGUAGE_STORAGE_KEY);
      if (UI_LANGUAGES.has(storedLanguage)) return storedLanguage;
      const browserLanguage = (window.navigator.languages && window.navigator.languages[0]) ||
        window.navigator.language ||
        "en";
      return String(browserLanguage).toLowerCase().startsWith("zh") ? "zh" : "en";
    }

    function setUiLanguage(language, options) {
      const nextLanguage = UI_LANGUAGES.has(language) ? language : "en";
      currentUiLanguage = nextLanguage;
      root.dataset.uiLanguage = nextLanguage;
      document.documentElement.lang = nextLanguage === "zh" ? "zh-CN" : "en";
      document.title = t("documentTitle");
      refs.langButtons.forEach((button) => {
        const isActive = button.dataset.uiLang === nextLanguage;
        button.classList.toggle("active", isActive);
        button.setAttribute("aria-pressed", isActive ? "true" : "false");
      });
      applyStaticTranslations();
      if (!options || options.persist !== false) {
        safeLocalStorageSet(UI_LANGUAGE_STORAGE_KEY, nextLanguage);
      }
      if (!options || options.render !== false) renderAll();
    }

    function applyStaticTranslations() {
      root.querySelectorAll("[data-i18n]").forEach((element) => {
        element.textContent = t(element.dataset.i18n);
      });
      root.querySelectorAll("[data-i18n-placeholder]").forEach((element) => {
        element.setAttribute("placeholder", t(element.dataset.i18nPlaceholder));
      });
      root.querySelectorAll("[data-i18n-aria-label]").forEach((element) => {
        element.setAttribute("aria-label", t(element.dataset.i18nAriaLabel));
      });
      root.querySelectorAll("[data-i18n-title]").forEach((element) => {
        element.setAttribute("title", t(element.dataset.i18nTitle));
      });
    }

    function scrollToAbout() {
      scrollToElement(refs.aboutSection, "start");
    }

    function scrollToWorkspacePanel(panelKey) {
      if (!PANEL_KEYS.includes(panelKey)) return;
      state = State.setActivePanel(state, panelKey);
      renderResponsivePanels();
      const targetPanel = refs.workspacePanels.find((panel) => panel.dataset.panel === panelKey);
      if (targetPanel) {
        scrollToElement(targetPanel, "center");
      }
    }

    function scrollToElement(element, block) {
      const behavior = reducedMotion() ? "auto" : "smooth";
      if (block === "center") {
        element.scrollIntoView({ block: "center", behavior });
        return;
      }
      const headerHeight = refs.productBar.getBoundingClientRect().height;
      const top = element.getBoundingClientRect().top + window.scrollY - headerHeight - 12;
      window.scrollTo({ top: Math.max(0, top), behavior });
    }

    // 2026-12-08 默认方案（用户确认）：RRF 全库两路融合召回，按问题类型拆 PICO/PECO，同类文献内部打分、
    // 按问题类型倾向取材；Jev 筛选开、要求匹配开、保守替换开、病种优先关。每组 15 条，全题最多 240 条。
    // 网页只让改全库入围下限，其余固定发给后端；服务端自身的默认值不变。
    const FIXED_RETRIEVAL = Object.freeze({
      retrievalProfile: "rrf", recall_policy: "full_rrf", selection_policy: "family", picoMode: "typed", global_items: 240,
    });
    const FIXED_RULES = Object.freeze({
      jev_enabled: "on", disease_first: "off", disease_include_untagged: "off", intervention_required: "on", pico_swap: "on",
    });
    // Keep the old raw field and the original payload contract. Old HTML or old JS
    // can still submit a raw value while a static release propagates.
    const rawTau = document.getElementById("aw-fusion-tau");
    const displayTau = document.getElementById("aw-fusion-score");
    const defaultTau = "0.001";
    const scoreFromRaw = x => 1 + 9406089 * x / (100 + 91961 * x);
    const rawLimit = 2 / 61;
    let tauInput = rawTau;

    function fusionTau() {
      return rawTau.value.trim() || defaultTau;
    }

    // The server compares Fraction(str(tau)) against reciprocal ranks. Convert
    // the decimal the reader typed, and keep equal scores on the admitted side.
    function fractionOfDecimal(text) {
      const [mantissa, exp = "0"] = text.toLowerCase().split("e");
      const places = (mantissa.split(".")[1] || "").length - Number(exp);
      const digits = BigInt(mantissa.replace(".", ""));
      return places >= 0 ? [digits, 10n ** BigInt(places)] : [digits * 10n ** BigInt(-places), 1n];
    }
    function rawFromScore(text) {
      const [n, d] = fractionOfDecimal(text);
      if (n < d || n > 100n * d) return null;
      const num = 100n * (n - d);
      const den = 9498050n * d - 91961n * n;
      if (!num) return "0";
      const digits = 40 + text.length;
      let raw = Number(String(num * 10n ** BigInt(digits) / den) + "e-" + digits);
      if (raw === 0) return null;
      const [rn, rd] = fractionOfDecimal(String(raw));
      if (rn * den > num * rd) {
        const bits = new DataView(new ArrayBuffer(8));
        bits.setFloat64(0, raw);
        bits.setBigUint64(0, bits.getBigUint64(0) - 1n);
        raw = bits.getFloat64(0);
      }
      return raw > 0 ? String(raw) : null;
    }

    if (displayTau && rawTau) {
      const valueLabel = document.getElementById("aw-tau-value");
      let presented, stored;
      function showRaw() {
        const text = fusionTau();
        const value = Number(text);
        if (!Number.isFinite(value) || value < 0 || value > rawLimit) {
          displayTau.value = "";
          displayTau.setCustomValidity("原始值越界，请恢复默认。");
          valueLabel.textContent = "—";
          return;
        }
        stored = text;
        // Format only the display. Leaving it untouched round-trips the cached raw decimal.
        presented = String(Number((scoreFromRaw(value)).toFixed(12)));
        displayTau.value = presented;
        displayTau.setCustomValidity("");
        valueLabel.textContent = text;
      }
      function readScore() {
        displayTau.setCustomValidity("");
        const text = displayTau.value.trim();
        const valid = displayTau.validity.valid && text.length <= 128;
        const raw = !valid ? null : (text === "" ? defaultTau : rawFromScore(text));
        if (raw === null) {
          displayTau.setCustomValidity("请输入 1–100 之间的门槛分。Enter a score from 1 to 100.");
          valueLabel.textContent = "—";
          return;
        }
        rawTau.value = raw;
        stored = raw;
        presented = text;
        valueLabel.textContent = raw;
      }
      function syncScore() {
        if (displayTau.value !== presented || displayTau.validity.badInput) readScore();
        else if (fusionTau() !== stored) showRaw();
      }
      displayTau.addEventListener("input", readScore);
      displayTau.addEventListener("change", syncScore);
      displayTau.addEventListener("blur", () => {
        if (!displayTau.value && displayTau.validity.valid) showRaw();
      });
      for (const event of ["input", "change"]) rawTau.addEventListener(event, showRaw);
      document.getElementById("aw-fusion-reset").addEventListener("click", () => {
        rawTau.value = defaultTau;
        showRaw();
        displayTau.focus();
      });
      rawTau.form.addEventListener("reset", () => queueMicrotask(showRaw));
      window.addEventListener("pageshow", syncScore);
      rawTau.form.addEventListener("submit", syncScore, true);
      showRaw();
      document.getElementById("aw-rrf-legacy").style.display = "none";
      rawTau.disabled = true;
      displayTau.disabled = false;
      document.getElementById("aw-rrf-scale").hidden = false;
      tauInput = displayTau;
    }

    async function submitCurrentQuestion(retry = null) {
      const question = refs.questionInput.value.trim();
      if (state.status === "running") return;
      if (!question) {
        renderInlineError(t("questionRequired"));
        refs.questionInput.focus();
        return;
      }
      // 开了粘贴模式却没贴东西，就是什么都没要求——与其发一个会退回生成的请求，
      // 不如当场说清楚。
      if (!retry && pasteModeOn() && !refs.pasteInput.value.trim()) {
        renderInlineError(t("pasteRequired"));
        refs.pasteInput.focus();
        return;
      }

      if (!retry && !tauInput.reportValidity()) return;
      lastQuestion = question;
      clearInlineError();
      userCancelled = false;
      const startedAt = new Date().toISOString();
      const startedMs = Date.now();
      state = State.startRun(state, question, startedAt);
      activeController = new AbortController();
      // 开推理的那一次后端预算就更长，所以本地的中断计时器也要跟着放长——否则
      // 后端还在跑、浏览器已经把请求掐了，用户看到「请求已取消」，而那笔钱照样花了。
      const anchorReasoning = retry ? retry.anchorReasoning : reasoningOn();

      renderAll();

      const model = selectedModel();
      const rawAnswer = pasteModeOn() ? refs.pasteInput.value.trim() : "";
      lastRequest = retry || {
        ...FIXED_RETRIEVAL,
        selectionRules: { ...FIXED_RULES },
        fusion_tau: fusionTau(),
        apiBase, question, model, rawAnswer, anchorReasoning,
      };

      activeTimeout = window.setTimeout(() => {
        if (activeController) activeController.abort();
      }, Api.requestTimeoutMs(anchorReasoning, lastRequest));
      try {
        const payload = await Api.requestStreamedChat({
          ...lastRequest,
          signal: activeController.signal,
          onStage: (stage) => {
            state = State.recordStage(state, stage, new Date().toISOString());
            renderPipeline();
            renderRunControls();
            // 三栏已经摆出来时，Ⓑ/Ⓒ 的占位要跟着说到哪一步了。
            renderAnchorReview();
          },
          onRawAnswerDelta: (chunk) => {
            const next = State.appendRawAnswerDelta(state, chunk);
            if (next === state) return;
            state = next;
            // 只重画三栏。一个 delta 走一遍 renderAll 会把整页（面板、筛选器、审计表）
            // 全部重建一次，而这期间每 ~150ms 就来一个 delta。
            renderAnchorReview();
          },
          onKeepalive: (data) => {
            const next = State.setLivePhase(state, data && data.phase);
            if (next === state) return;
            state = next;
            renderAnchorReview();
          },
          onRawAnswer: (rawAnswer) => {
            state = State.receiveRawAnswer(state, rawAnswer);
            renderRawPanel();
            renderPipeline();
            renderSummary();
            // 完整的 raw_answer 覆盖拼接结果：三栏这时重画，Ⓐ 换成它、光标撤掉。
            renderAnchorReview();
          },
        });
        const completedAt = new Date().toISOString();
        const vm = Adapter.normalizeResponse(payload, {
          question,
          startedAt,
          completedAt,
          observedLatencyMs: Date.now() - startedMs,
          stageEvents: state.stageEvents,
        });
        state = State.completeRun(state, payload, vm, completedAt);
        renderAll();
        showToast(t(state.notice));
      } catch (error) {
        const info = userCancelled ? Api.buildErrorInfo("CANCELLED", null, null) : Api.errorInfoFromException(error);
        state = userCancelled ? State.cancelRun(state, new Date().toISOString()) : State.failRun(state, info, new Date().toISOString());
        renderAll();
        renderInlineError(localizedErrorMessage(info));
      } finally {
        if (activeTimeout) window.clearTimeout(activeTimeout);
        activeTimeout = null;
        activeController = null;
        userCancelled = false;
      }
    }

    function cancelCurrentRun() {
      if (!activeController) return;
      userCancelled = true;
      activeController.abort();
    }

    function clearCurrentRun() {
      if (activeController) {
        userCancelled = true;
        activeController.abort();
      }
      refs.questionInput.value = "";
      // 粘贴的答案也要清。只清问题的话，换一个问题再点运行，Anchor 校验的仍然是
      // 上一段贴进来的旧文字，而界面上看不出任何异样。
      refs.pasteInput.value = "";
      setPasteMode(false);
      lastQuestion = "";
      state = State.clearRun();
      clearInlineError();
      renderAll();
      refs.questionInput.focus();
    }

    async function checkConnection() {
      const testBase = refs.apiBaseInput.value || apiBase;
      connection = { status: "checking", health: null, ready: null, dependencies: {}, error: null };
      renderConnection();
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 15000);
      try {
        connection = await Api.testConnection({ apiBase: testBase, signal: controller.signal });
      } finally {
        window.clearTimeout(timeout);
        renderConnection();
        renderSettingsStatus();
      }
    }

    function openSettings() {
      refs.apiBaseInput.value = apiBase;
      refs.settingsPanel.hidden = false;
      refs.settingsPanel.setAttribute("aria-hidden", "false");
      refs.apiBaseInput.focus();
      renderSettingsStatus();
    }

    function closeSettings() {
      refs.settingsPanel.hidden = true;
      refs.settingsPanel.setAttribute("aria-hidden", "true");
      refs.settingsButton.focus();
    }

    function saveApiBase() {
      let normalized;
      try {
        normalized = Api.normalizeApiBase(refs.apiBaseInput.value);
        Api.buildApiUrl(normalized, Api.HEALTH_PATH);
      } catch (_error) {
        renderSettingsMessage(t("apiInvalid"), "error");
        return;
      }
      apiBase = normalized;
      // 换了后端就重取清单：不重取的话，下拉栏列的还是上一个后端的模型，选中一个
      // 新后端不认的，只会拿到一个 400。
      loadModelCatalog();
      safeLocalStorageSet(Api.API_STORAGE_KEY, apiBase);
      refs.apiBaseInput.value = apiBase;
      state = State.clearRun();
      renderAll();
      renderSettingsMessage(t("apiSaved"), "ok");
      checkConnection();
    }

    function resetApiBase() {
      apiBase = Api.DEFAULT_API_BASE_URL;
      loadModelCatalog();
      refs.apiBaseInput.value = apiBase;
      safeLocalStorageSet(Api.API_STORAGE_KEY, apiBase);
      state = State.clearRun();
      renderAll();
      renderSettingsMessage(t("apiDefaultRestored"), "ok");
      checkConnection();
    }

    function renderAll() {
      root.dataset.runState = state.status;
      renderConnection();
      renderQuestionHeader();
      renderRunControls();
      renderPipeline();
      renderSummary();
      renderFrameworkChecks();
      renderClinicalImpact();
      renderKeyCorrections();
      renderRawPanel();
      renderCorrectedPanel();
      renderAuditTabs();
      renderResponsivePanels();
      renderAnchorReview();
      window.ClinicalResults.render(state.response, root.dataset.uiLanguage);
      // Re-apply after every render: the panels rebuild their nodes, so the selected
      // claim would otherwise lose its marking and the position readout would go stale.
      applyClaimSelection();
    }

    function renderConnection() {
      const label = connectionLabel(connection.status);
      refs.connectionBadge.className = `aw-connection aw-connection-${connection.status}`;
      refs.connectionBadge.textContent = label;
      refs.apiHost.textContent = Api.apiHostLabel(apiBase);
    }

    // 运行标签「厂商 / 模型」。模型名本身已带厂商前缀（anthropic/claude-haiku-4.5、
    // deepseek/deepseek-chat）时只显示模型名：后端直连 Anthropic / OpenAI 之后回的是下拉里的
    // id，原来的拼法会显示成「anthropic / anthropic/claude-haiku-4.5」（2026-11-11）。
    function modelTagText(provider, model) {
      const name = String(model == null ? "" : model);
      return name.includes("/") ? name : `${provider} / ${name}`;
    }

    function renderQuestionHeader() {
      const vm = state.viewModel;
      refs.taskTitle.textContent = vm ? vm.query.title : t("taskTitleIdle");
      refs.topicTag.textContent = vm ? t("currentRun") : t("ready");
      refs.modelTag.textContent = vm ? modelTagText(vm.provider, vm.model) : t("serverConfiguredModel");
    }

    // ---------------------------------------------------------------- 基座模型
    //
    // 换的是**生成 A 的那个模型**，不是 Anchor 的核验模型。A 框是被核验的那个对象，
    // 换模型的意义就在于看不同模型会说出什么、Anchor 又会怎么判它；尺子跟着变，
    // 两次运行之间就什么都比不了了。后端也是这么实现的：模型覆盖只交给 RawAnswerService。

    const MODEL_STORAGE_KEY = "ANCHOR_BASE_MODEL";
    let modelCatalog = null;

    // ------------------------------------------------------------------ 推理模式
    //
    // 决定**这一次**矫正调用要不要开推理（请求体里的 ``anchor_reasoning``）。两个
    // 模式的代价差一个数量级：后端实测矫正调用开推理 112～155 秒、关推理 20～40 秒，
    // 开推理的产出更厚。所以这是一个每次提问都能改的开关，而不是一个部署时定下的
    // 配置——该由要等的那个人决定要不要等。
    //
    // 默认**关**：大多数问题不值得多等两分钟，而一个默认开着的开关会让第一次用这个
    // 站点的人以为它本来就这么慢。
    //
    // 三栏界面里**不标注**模式：用户明确要求过不要那个标注。开没开只体现在这个开关
    // 自己的状态上，以及响应里的 ``anchor_review.reasoning``（给审计看的）。
    // 三个常量声明在模块作用域（文件顶部），不在这里：``initWorkspace`` 在读到这一段
    // 之前就调用了 ``setReasoningMode``，而 ``const`` 不像函数声明那样提升——写在这里
    // 会在初始化时抛 ReferenceError，整个工作台一个事件都绑不上。
    function storedReasoningChoice() {
      return safeLocalStorageGet(REASONING_STORAGE_KEY) || "";
    }

    function reasoningOn() {
      return refs.reasoningSwitch.getAttribute("aria-checked") === "true";
    }

    function setReasoningMode(on) {
      refs.reasoningSwitch.setAttribute("aria-checked", on ? "true" : "false");
      // 提示只在开着的时候出现：关着时它说的那件事没有发生，摆在那里只是噪声。
      refs.reasoningHint.hidden = !on;
      // 记不住只是下次要重选，不该因此让页面不能用（隐私模式下写不进去）。
      safeLocalStorageSet(REASONING_STORAGE_KEY, on ? REASONING_ON : REASONING_OFF);
    }

    function storedModelChoice() {
      try {
        return window.localStorage.getItem(MODEL_STORAGE_KEY) || "";
      } catch (error) {
        return "";
      }
    }

    function rememberModelChoice() {
      try {
        window.localStorage.setItem(MODEL_STORAGE_KEY, refs.modelSelect.value || "");
      } catch (error) {
        // 隐私模式下写不进去。记不住只是下次要重选，不该因此让页面不能用。
      }
    }

    function selectedModel() {
      const value = refs.modelSelect.value || "";
      // 选中的就是默认项时不发这个字段：让后端按它自己的配置走，少一处可能不一致的地方。
      if (!modelCatalog || value === modelCatalog.default) return "";
      return value;
    }

    async function loadModelCatalog() {
      const catalog = await Api.fetchModelCatalog({ apiBase });
      if (!catalog) {
        // 取不到清单就把下拉栏收起来，而不是摆一个猜出来的清单：列一个后端不认的
        // 模型，用户选中之后只会拿到一个 400。
        refs.modelSelect.hidden = true;
        return;
      }
      modelCatalog = catalog;
      refs.modelSelect.hidden = false;
      while (refs.modelSelect.firstChild) refs.modelSelect.removeChild(refs.modelSelect.firstChild);
      catalog.models.forEach((model) => {
        const option = document.createElement("option");
        option.value = model.id;
        const price = Number(model.input_per_million_usd);
        const suffix = Number.isFinite(price) ? ` · $${price.toFixed(2)}/M` : "";
        option.textContent = `${model.label}${suffix}`;
        option.title = model.id;
        refs.modelSelect.appendChild(option);
      });
      const remembered = storedModelChoice();
      const known = catalog.models.some((model) => model.id === remembered);
      refs.modelSelect.value = known ? remembered : catalog.default;
    }

    // ---------------------------------------------------------------- 粘贴校正

    // 粘贴区只有一个节点：开启时搬进 A 框正文（贴在它该出现的地方），关闭时搬回提问卡片。
    // 搬家而不是复制，是为了让「值」始终只有一处——两个输入框会立刻带来哪个为准的问题。
    // ``pasteHome`` 声明在 initWorkspace 顶部的状态里：函数声明会提升，``const`` 不会，
    // 而 rememberPasteHome() 在那之前就被调用了。
    function rememberPasteHome() {
      pasteHome.parent = refs.pasteWrap.parentNode;
      pasteHome.next = refs.pasteWrap.nextSibling;
    }

    function movePasteInto(on) {
      if (!pasteHome.parent) return;
      // 三栏模式下 A 框是藏着的，把输入框搬进去等于把它藏起来：这种情况留在提问卡片里。
      if (on && !reviewActive) {
        // 放在「尚未生成原始回答」那块之前：A 框里原始答案本来就出现在这个位置。
        refs.rawText.parentNode.insertBefore(refs.pasteWrap, refs.rawText);
      } else if (refs.pasteWrap.parentNode !== pasteHome.parent) {
        pasteHome.parent.insertBefore(refs.pasteWrap, pasteHome.next);
      }
    }

    // 粘贴模式的状态就记在这个按钮的 aria-expanded 上：它是唯一的入口，所以
    // 「按钮看起来什么状态」和「这一次实际走哪条路」不可能对不上。
    function pasteModeOn() {
      return refs.pasteHere.getAttribute("aria-expanded") === "true";
    }

    function setPasteMode(on) {
      refs.pasteWrap.hidden = !on;
      // 贴答案时不生成 A，所以选哪个模型没有意义——把它收起来，省得让人以为
      // 贴进来的文字会被某个模型改写。
      refs.modelSelect.disabled = on;
      // 改的是 **i18n 键**，不是文本。``applyStaticTranslations`` 会把每个
      // ``[data-i18n]`` 元素的 textContent 重设成那个键对应的译文；直接写 textContent
      // 的话，切换界面语言会把按钮文案刷回「粘贴答案」，而粘贴区还开着——标签和状态
      // 当场互相矛盾。
      refs.pasteHere.setAttribute("aria-expanded", on ? "true" : "false");
      refs.pasteHere.dataset.i18n = on ? "pasteHereCancel" : "pasteHere";
      refs.pasteHere.textContent = t(refs.pasteHere.dataset.i18n);
      // 粘贴模式下没有模型会写 A，原来那句「这个选择只决定 A 框由哪个模型生成」
      // 留在那里就是错的。同样只换 i18n 键，切语言才不会刷回去。
      refs.modelNote.dataset.i18n = on ? "pasteModeNote" : "baseModelNote";
      refs.modelNote.textContent = t(refs.modelNote.dataset.i18n);
      movePasteInto(on);
      renderRunControls();
    }

    function togglePasteMode() {
      const next = !pasteModeOn();
      setPasteMode(next);
      if (next) refs.pasteInput.focus();
    }

    function renderRunControls() {
      const question = refs.questionInput.value.trim();
      const running = state.status === "running";
      refs.runButton.disabled = running || !question;
      refs.runButton.textContent = running ? t("runningVerification") : t("runVerification");
      refs.cancelButton.hidden = !running;
      refs.retryButton.hidden = running || !lastQuestion || !(state.retryReview || (state.status === "failed" && state.error?.retryable !== false));
      refs.copyQuestionButton.disabled = !question;
      // 跑着的时候冻住这个开关：请求体已经发出去了，中途拨动它只会让界面说的
      // 和这一次实际用的模式不一样。
      refs.reasoningSwitch.disabled = running;
      refs.clearButton.disabled = running ? false : !question && !state.viewModel && !state.rawAnswer;
      refs.exportMarkdownButton.disabled = !state.viewModel;
      refs.exportJsonButton.disabled = !state.viewModel;
      refs.downloadAuditJsonButton.disabled = !state.viewModel;
      refs.copyKeyCorrectionsButton.disabled = !state.viewModel;
      refs.copyQueryIdButton.disabled = !state.viewModel;
      refs.copyRunDetailsButton.disabled = !state.viewModel;
      refs.copyQueryIdPanelButton.disabled = !state.viewModel;
      refs.copyRunDetailsPanelButton.disabled = !state.viewModel;
      refs.statusText.textContent = statusText();
    }

    function renderPipeline() {
      replaceChildren(refs.pipeline);
      state.phases.forEach((phase) => {
        const item = create("li", { className: `aw-stage aw-stage-${phase.status}` });
        item.append(
          create("span", { className: "aw-stage-icon", text: phaseIcon(phase.status), ariaHidden: "true" }),
          create("span", { className: "aw-stage-label", text: phaseLabel(phase) }),
          create("span", { className: "aw-stage-state", text: statusLabel(phase.status) }),
        );
        refs.pipeline.appendChild(item);
      });
    }

    function renderSummary() {
      const vm = state.viewModel;
      const raw = state.rawAnswer;
      refs.summaryGrid.replaceChildren(
        metric(t("metricEvidenceStatus"), vm ? evidenceStatusLabel(vm.evidenceStatus) : "-"),
        metric(t("metricConfidence"), vm && vm.confidence !== null ? vm.confidence : "-"),
        metric(t("metricCitations"), vm ? vm.metrics.citationCount : "-"),
        metric(t("metricTotalClaims"), vm ? vm.metrics.totalClaims : "-"),
        metric(t("metricSupportedClaims"), vm ? vm.metrics.supportedClaims : "-"),
        metric(t("metricCorrectedClaims"), vm ? vm.metrics.correctedClaims : "-"),
        metric(t("metricUnsupportedClaims"), vm ? vm.metrics.unsupportedClaims : "-"),
        metric(t("metricNotVerifiableClaims"), vm ? vm.metrics.notVerifiableClaims : "-"),
        metric(t("metricTotalLatency"), vm ? Adapter.formatLatency(vm.latency.totalMs || vm.latency.observedMs) : "-"),
      );
      refs.modelTag.textContent = vm
        ? modelTagText(vm.provider, vm.model)
        : raw
          ? modelTagText(Adapter.valueOrDash(raw.provider), Adapter.valueOrDash(raw.model))
          : t("serverConfiguredModel");
    }

    function renderFrameworkChecks() {
      const vm = state.viewModel;
      const checks = vm && Array.isArray(vm.frameworkChecks) ? vm.frameworkChecks : [];
      replaceChildren(refs.frameworkChecks);
      if (!checks.length) {
        refs.frameworkChecks.appendChild(create("p", {
          className: "aw-empty-inline",
          text: t("noFrameworkChecks"),
        }));
        return;
      }
      checks.forEach((check) => {
        const button = create("button", {
          className: `aw-check-chip aw-check-${check.status.toLowerCase().replace(/\s+/g, "-")}`,
          type: "button",
          text: `${check.label}: ${frameworkStatusLabel(check.status)}`,
        });
        button.addEventListener("click", () => {
          if (check.correctionId || check.claimId) focusCorrection(check.correctionId, check.claimId);
        });
        refs.frameworkChecks.appendChild(button);
      });
    }

    function renderClinicalImpact() {
      const vm = state.viewModel;
      refs.clinicalImpact.hidden = true;
      replaceChildren(refs.clinicalImpact);
      if (!vm || !Array.isArray(vm.clinicalImpacts) || !vm.clinicalImpacts.length) return;
      refs.clinicalImpact.hidden = false;
      vm.clinicalImpacts.forEach((impact) => {
        refs.clinicalImpact.appendChild(create("p", { text: String(impact) }));
      });
    }

    function renderKeyCorrections() {
      const vm = state.viewModel;
      replaceChildren(refs.keyCorrections);
      const title = create("div", { className: "aw-section-title-row" });
      title.append(
        create("h2", { className: "aw-section-title", text: t("keyCorrections") }),
        create("button", {
          className: "aw-ghost-button",
          type: "button",
          text: t("copyKeyCorrections"),
          onClick: () => copyCurrent("keyCorrections"),
        }),
      );
      refs.keyCorrections.appendChild(title);

      if (!vm) {
        refs.keyCorrections.appendChild(create("p", { className: "aw-empty-inline", text: t("runForCorrections") }));
        return;
      }
      if (!vm.keyCorrections.length) {
        refs.keyCorrections.appendChild(create("p", { className: "aw-empty-inline", text: t("noMaterialCorrection") }));
        return;
      }
      const list = create("div", { className: "aw-key-list" });
      vm.keyCorrections.forEach((item) => {
        const button = create("button", {
          className: `aw-key-card aw-severity-${item.severity}`,
          type: "button",
        });
        button.append(
          create("span", { className: "aw-key-type", text: categoryLabel(item.category) }),
          create("span", { className: "aw-key-summary", text: item.summary }),
          create("span", { className: "aw-key-meta", text: t("keyMeta", { severity: severityLabel(item.severity), claimId: claimLabel(item.claimId) }) }),
        );
        button.addEventListener("click", () => focusCorrection(item.id, item.claimId));
        list.appendChild(button);
      });
      refs.keyCorrections.appendChild(list);
    }

    function renderRawPanel() {
      const vm = state.viewModel;
      const raw = vm ? vm.rawAnswer : normalizeRawDuringStream(state.rawAnswer);
      replaceChildren(refs.rawMeta);
      refs.rawProvider.textContent = raw.provider || "-";
      refs.rawModel.textContent = raw.model || "-";
      refs.rawVerification.textContent = verificationStatusLabel(raw.verificationStatus || "uncorrected");
      refs.copyRawButton.disabled = !(vm || state.rawAnswer);
      // No markers, no flagged list. This panel exists to show what the model
      // said before Anchor touched it; annotating it with verification results
      // destroys the comparison it is here to provide. Where a claim failed is
      // the corrected panel's job, and every correction -- including the ones
      // that could not be located in the text -- is listed under Corrections.
      renderMarkdown(refs.rawText, raw.text || t("noRawAnswer"), {
        markers: [],
        citations: vm ? vm.citations : [],
        onCitation: focusCitation,
      });
    }


    function renderCorrectedPanel() {
      const vm = state.viewModel;
      refs.correctedEvidence.textContent = vm ? evidenceStatusLabel(vm.evidenceStatus) : "-";
      // Section 3.4: confidence stays null until Anchor has a real calibration method,
      // and a bare "confidence -" in the panel header reads like a missing value rather
      // than a deliberate absence. Hide the field instead, and never invent one.
      const hasConfidence = !!vm && vm.confidence !== null && vm.confidence !== undefined && vm.confidence !== "";
      refs.confidenceWrap.hidden = !hasConfidence;
      refs.correctedConfidence.textContent = hasConfidence ? String(vm.confidence) : "";
      refs.copyCorrectedButton.disabled = !vm;
      refs.correctedModeButtons.forEach((button) => {
        const active = button.dataset.mode === state.correctedMode;
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", active ? "true" : "false");
      });
      const segments = vm && Array.isArray(vm.annotatedAnswer) ? vm.annotatedAnswer : [];
      if (segments.length) {
        // The Raw Answer is the document. Only what evidence disagreed with is
        // marked; a sentence that held up is printed exactly as the model wrote
        // it. Rebuilding the answer out of verified claims handed the reader
        // something they had never seen, which is what this replaces.
        renderAnnotatedAnswer(refs.correctedText, segments, state.correctedMode === "tracked");
      } else {
        const text = vm ? vm.correctedAnswer.text : t("correctedPending");
        const markers = vm && state.correctedMode === "tracked" ? correctedMarkers(vm) : [];
        renderMarkdown(refs.correctedText, text, {
          markers,
          onClaim: focusByClaimOnly,
          citations: vm ? vm.citations : [],
          onCitation: focusCitation,
        });
      }
      renderCorrectedReferences(vm);
    }

    // clean   -- the answer as it should now read: corrections applied in place.
    // tracked  -- what changed: the original struck through above its replacement.
    // Either way an untouched sentence is untouched, with no colour on it. Colour
    // only means something while it is rare.
    // A segment is one sentence, but the Raw Answer it came from is a document:
    // numbered headings, bullet lists, bold labels. Rendering every segment as a
    // bare <p> threw all of that away -- panel A came out as 6 paragraphs and 5
    // lists, panel B as 35 flat paragraphs with ten literal "**" pairs on screen,
    // so the two panels could not be read side by side at all.
    const LIST_ITEM_RE = /^[-*\u2022]\s+/;
    const HEADING_RE = /^(?:#{1,4}\s+|\*\*[^*]+\*\*[：:]?$)/;

    // The gallery marks the phrase that changed, not the sentence that contains
    // it: a few red struck words where text was cut, a few green ones where it
    // was added, and the rest of the line untouched. Our corrections arrive whole
    // -- "here is the sentence, here is its replacement" -- so rendering them as
    // was/fix printed the sentence twice, once plain and once in green.
    // Diffing the pair recovers the phrase level the marks are designed for.
    const TOKEN_RE = /[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]|[A-Za-z0-9][A-Za-z0-9.,%-]*|\s+|./gu;

    function tokenize(text) {
      return String(text || "").match(TOKEN_RE) || [];
    }

    // Longest common subsequence over tokens. Sentences are short enough that the
    // quadratic table is cheaper than being clever, and a guard keeps a runaway
    // pair from costing anything: past the cap the caller falls back to whole-
    // sentence marking, which is correct, just coarser.
    const DIFF_TOKEN_CAP = 400;

    function diffTokens(before, after) {
      const a = tokenize(before);
      const b = tokenize(after);
      if (a.length > DIFF_TOKEN_CAP || b.length > DIFF_TOKEN_CAP) return null;
      const rows = a.length + 1;
      const cols = b.length + 1;
      const table = new Uint16Array(rows * cols);
      for (let i = a.length - 1; i >= 0; i -= 1) {
        for (let j = b.length - 1; j >= 0; j -= 1) {
          table[i * cols + j] = a[i] === b[j]
            ? table[(i + 1) * cols + j + 1] + 1
            : Math.max(table[(i + 1) * cols + j], table[i * cols + j + 1]);
        }
      }
      const runs = [];
      const push = (type, text) => {
        const last = runs[runs.length - 1];
        if (last && last.type === type) last.text += text;
        else runs.push({ type, text });
      };
      let i = 0;
      let j = 0;
      while (i < a.length && j < b.length) {
        if (a[i] === b[j]) { push("same", a[i]); i += 1; j += 1; }
        else if (table[(i + 1) * cols + j] >= table[i * cols + j + 1]) { push("del", a[i]); i += 1; }
        else { push("ins", b[j]); j += 1; }
      }
      while (i < a.length) { push("del", a[i]); i += 1; }
      while (j < b.length) { push("ins", b[j]); j += 1; }
      // Whitespace-only marks are noise; fold them into the surrounding text.
      return compactRuns(runs.filter((run) => run.type === "same" || run.text.trim()));
    }

    // Chinese diffs character by character, so a reworded clause comes back as a
    // dozen one-character marks with two-character gaps between them -- true, and
    // unreadable. Where a run of unchanged text is shorter than this, it is
    // cheaper to re-mark it than to break the phrase around it, which is how the
    // gallery's marks look: a few chunky spans, not confetti.
    const MIN_UNCHANGED_RUN = 4;

    function compactRuns(runs) {
      const out = [];
      for (let i = 0; i < runs.length; i += 1) {
        const run = runs[i];
        const previous = out[out.length - 1];
        if (run.type === "same" && run.text.length < MIN_UNCHANGED_RUN
            && previous && previous.type !== "same") {
          const next = runs[i + 1];
          if (next && next.type !== "same") {
            if (previous.type === next.type) {
              // Same side both ways: one run, not two with the text repeated in
              // the middle -- that is what produced "provided provided".
              previous.text += run.text + next.text;
              i += 1;
              continue;
            }
            // Opposite sides: the text was neither cut nor added, so it has to
            // stand in the deletion and in the insertion both.
            previous.text += run.text;
            next.text = run.text + next.text;
            continue;
          }
        }
        if (previous && previous.type === run.type) previous.text += run.text;
        else out.push({ ...run });
      }
      return out;
    }

    function segmentBlock(segment) {
      const text = String(segment.text || "");
      // The correction is built from the claim, which keeps the bullet the
      // sentence arrived with. Rendered inside a <li> that already draws one,
      // the reader gets "- text" sitting next to the list's own marker.
      const corrected = segment.correctedText ? String(segment.correctedText) : null;
      if (LIST_ITEM_RE.test(text)) {
        return {
          kind: "li",
          text: text.replace(LIST_ITEM_RE, ""),
          corrected: corrected ? corrected.replace(LIST_ITEM_RE, "") : null,
        };
      }
      if (HEADING_RE.test(text.trim())) {
        return { kind: "h", text: text.replace(/^#{1,4}\s+/, ""), corrected };
      }
      return { kind: "p", text, corrected };
    }

    // clean   -- the answer as it should now read. Prose only: the corrected
    //            wording already carries its own caveat, so the rules, badges
    //            and notes add nothing a reader of the sentence does not have.
    // tracked -- the full trail: what was struck, what replaced it, which
    //            verdict produced it, where the KB had nothing, and the notes.
    function fillSegment(line, segment, tracked, block) {
      const blockText = block.text;
      const corrected = block.corrected;
      if (!tracked) {
        appendBoldText(line, corrected || blockText);
        return;
      }

      // A sentence the KB had nothing on is marked; one where evidence was found
      // and did not settle it is not. Both end as "not verifiable" and only the
      // first is a gap the reader can act on.
      if (segment.status === "unverifiable" && segment.unverifiableReason === "no_evidence") {
        const span = create("span", { className: "aw-seg__text" });
        appendBoldText(span, blockText);
        line.appendChild(span);
        line.appendChild(create("small", { className: "aw-seg__gap", text: t("noEvidenceInKb") }));
        return;
      }

      if (segment.status === "corrected" && corrected) {
        const verdictLabel = segment.verificationStatus
          ? t(`verification.${segment.verificationStatus}`) || segment.verificationStatus
          : null;
        const runs = diffTokens(blockText, corrected);
        if (runs) {
          runs.forEach((run) => {
            if (run.type === "same") {
              const span = create("span", { className: "aw-seg__text" });
              appendBoldText(span, run.text);
              line.appendChild(span);
              return;
            }
            const span = create("span", {
              className: run.type === "del" ? "aw-seg__was" : "aw-seg__fix",
            });
            appendBoldText(span, run.text);
            // The title is the whole of it; data-verdict drove a block caption
            // that phrase-level marks have no room for.
            if (verdictLabel) span.title = verdictLabel;
            line.appendChild(span);
          });
          if (segment.riskNote) {
            line.appendChild(create("small", { className: "aw-seg__note", text: segment.riskNote }));
          }
          return;
        }

        // Too long to diff: fall back to marking the whole sentence, which is
        // correct, just coarser than the gallery's phrase-level marks.
        const was = create("span", {
          className: segment.severity === "severe" ? "aw-seg__was" : "aw-seg__text",
        });
        appendBoldText(was, blockText);
        line.appendChild(was);
        const fix = create("span", { className: "aw-seg__fix" });
        appendBoldText(fix, corrected);
        if (segment.verificationStatus) {
          const verdict = t(`verification.${segment.verificationStatus}`)
            || segment.verificationStatus;
          fix.dataset.verdict = verdict;
          // The gallery marks a revision with a glyph and a colour and puts the
          // reason in the tooltip; the verdict was a block caption above every
          // fix, which is what turned a revised paragraph into a stack of cards.
          fix.title = verdict;
        }
        line.appendChild(fix);
      } else {
        const span = create("span", { className: "aw-seg__text" });
        appendBoldText(span, blockText);
        line.appendChild(span);
      }

      if (segment.riskNote) {
        line.appendChild(create("small", { className: "aw-seg__note", text: segment.riskNote }));
      }
    }

    function renderAnnotatedAnswer(container, segments, tracked) {
      replaceChildren(container);
      let list = null;
      let openBlock = null;
      segments.forEach((segment) => {
        const block = segmentBlock(segment);
        if (block.kind !== "li") list = null;

        // Nothing is marked in the clean view, so there is no reason for it to
        // break one of the Raw Answer's paragraphs into a paragraph per sentence.
        if (!tracked && block.kind === "p" && openBlock
            && openBlock.index === segment.blockIndex) {
          appendText(openBlock.node, " ");
          appendBoldText(openBlock.node, block.corrected || block.text);
          return;
        }
        openBlock = null;

        const flavour = tracked
          ? segment.severity || (segment.unverifiableReason === "no_evidence" ? "no-evidence" : "")
          : "";
        const status = tracked ? segment.status : "plain";
        const className = `aw-seg aw-seg--${status}${flavour ? ` aw-seg--${flavour}` : ""}`;

        if (block.kind === "li") {
          if (!list) {
            list = create("ul", { className: "aw-seg-list" });
            container.appendChild(list);
          }
          const item = create("li", { className });
          fillSegment(item, segment, tracked, block);
          list.appendChild(item);
          return;
        }

        const line = create("p", {
          className: block.kind === "h" ? `${className} aw-seg--heading` : className,
        });
        fillSegment(line, segment, tracked, block);
        container.appendChild(line);
        if (!tracked && block.kind === "p") {
          openBlock = { index: segment.blockIndex, node: line };
        }
      });
    }

    function renderCorrectedReferences(vm) {
      replaceChildren(refs.correctedReferences);
      const summary = create("summary", { text: t("correctedReferences", { count: vm ? vm.citations.length : 0 }) });
      refs.correctedReferences.appendChild(summary);
      if (!vm || !vm.citations.length) {
        refs.correctedReferences.appendChild(create("p", { className: "aw-empty-inline", text: t("noAnchorCitations") }));
        return;
      }
      const list = create("ol", { className: "aw-reference-list" });
      vm.citations.forEach((citation) => {
        const item = create("li");
        appendText(item, `${citation.id}: ${citation.title} | ${citation.source || citation.journal} | `);
        if (citation.href) {
          const link = safeLink(citation.href, citation.pmid ? `PMID ${citation.pmid}` : citation.doi ? `DOI ${citation.doi}` : t("citationSource"));
          item.appendChild(link);
        } else {
          appendText(item, t("noExternalLink"));
        }
        list.appendChild(item);
      });
      refs.correctedReferences.appendChild(list);
    }

    function renderAuditTabs() {
      refs.auditTabs.forEach((button) => {
        const active = button.dataset.auditTab === state.activeAuditTab;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", active ? "true" : "false");
      });
      refs.auditPanels.forEach((panel) => {
        panel.hidden = panel.dataset.auditPanel !== state.activeAuditTab;
      });
      renderCorrectionsTab();
      renderCitationsTab();
      renderRunDetailsTab();
    }

    function renderCorrectionsTab() {
      const vm = state.viewModel;
      replaceChildren(refs.correctionsSummary);
      replaceChildren(refs.correctionsList);
      populateSelect(refs.correctionCategoryFilter, CORRECTION_CATEGORIES, correctionCategory);
      populateSelect(refs.correctionStatusFilter, STATUS_FILTERS, correctionStatus);
      refs.correctionSearch.value = correctionSearch;

      if (!vm) {
        refs.correctionsSummary.appendChild(create("p", { className: "aw-empty-inline", text: t("noRunCorrections") }));
        refs.correctionsList.appendChild(emptyBlock(t("noCorrectionReturned")));
        return;
      }

      // Section 5: every count comes from the current claims, and each chip is a filter.
      renderClaimSummaryBar(vm);

      const corrections = filteredCorrections(vm.corrections)
        .slice()
        .sort((a, b) => byClaimOrder(a.claimId, b.claimId));
      if (!corrections.length) {
        refs.correctionsList.appendChild(emptyBlock(t("noCorrectionMatches")));
        return;
      }

      corrections.forEach((correction) => {
        const details = create("details", {
          className: `aw-correction-card aw-severity-${correction.severity}`,
          dataCorrectionId: correction.id,
          dataClaimId: correction.claimId,
        });
        details.open = correction.material || vm.corrections.length <= 3;
        const summary = create("summary", { className: "aw-correction-summary" });
        summary.append(
          create("span", { className: "aw-category-chip", text: categoryLabel(correction.category) }),
          create("span", { className: `aw-severity-chip aw-severity-${correction.severity}`, text: severityLabel(correction.severity) }),
          create("span", { className: "aw-correction-title", text: `${claimLabel(correction.claimId)} | ${verificationStatusLabel(correction.verificationStatus)}` }),
        );
        details.appendChild(summary);
        appendCorrectionFields(details, correction);
        // Selection is driven by a real click, never by the toggle event: cards that
        // render already open queue a toggle asynchronously, so keying off it made the
        // last auto-opened card select itself on every render, which then dragged B's
        // scroll position with it.
        details.addEventListener("click", () => {
          selectClaimFromAudit(correction.claimId, correction.id);
        });
        refs.correctionsList.appendChild(details);
      });
    }

    /* Section 3.1-3.3 of the UI audit. The old card put the backend's corrected_claim
       under a heading reading "Verified", falling back to the original claim when it was
       empty. For an unsupported claim the backend's text is
       "Anchor evidence does not support this claim: <claim>", so every unverified number
       in the claim was reprinted directly beneath the word "Verified".

       Rows are now named for what they hold, empty ones are dropped instead of stacking
       dashes, and the verification result is derived from the status rather than echoed. */
    /* "15 claims · 7 supported · 3 partially supported · 3 unsupported · 2 not
       verifiable", counted from the run rather than hardcoded, with each status acting
       as a filter and a visible way back to all claims. */
    function renderClaimSummaryBar(vm) {
      const counts = { supported: 0, partially_supported: 0, unsupported: 0, conflicting: 0, not_verifiable: 0 };
      vm.claims.forEach((claim) => {
        const key = String(claim.verificationStatus || "").toLowerCase();
        if (key in counts) counts[key] += 1;
      });

      const total = create("span", { className: "aw-summary-total", text: t("claimsTotal", { count: vm.claims.length }) });
      refs.correctionsSummary.appendChild(total);

      const chip = (statusKey, count) => {
        const active = correctionStatus === statusKey;
        const button = create("button", {
          className: `aw-status-chip aw-status-${safeClass(statusKey)}${active ? " active" : ""}`,
          type: "button",
        });
        button.setAttribute("aria-pressed", active ? "true" : "false");
        button.append(
          create("span", { className: "aw-chip-count", text: String(count) }),
          create("span", { className: "aw-chip-label", text: verificationStatusLabel(statusKey) }),
        );
        button.addEventListener("click", () => {
          correctionStatus = active ? "all" : statusKey;
          renderAuditTabs();
        });
        return button;
      };

      Object.keys(counts).forEach((key) => {
        if (!counts[key]) return;
        refs.correctionsSummary.appendChild(chip(key, counts[key]));
      });

      if (correctionStatus !== "all") {
        const clear = create("button", { className: "aw-chip-clear", type: "button", text: t("clearFilter") });
        clear.addEventListener("click", () => {
          correctionStatus = "all";
          renderAuditTabs();
        });
        refs.correctionsSummary.appendChild(clear);
      }
    }

    function appendCorrectionFields(details, correction) {
      const status = String(correction.verificationStatus || "").toLowerCase();
      const rows = [];
      const push = (label, value, className) => {
        if (value === null || value === undefined || value === "" || value === "-") return;
        rows.push(correctionRow(label, value, className));
      };

      push(t("correctionModelSaid"), correction.originalClaim);
      push(t("correctionVerified"), verificationResultText(correction, status), "aw-row-result");
      push(t("correctionSupportedPortion"), correction.supportedPortion);
      push(t("correctionUnsupportedPortion"), correction.unsupportedPortion, "aw-row-unsupported");
      if (status === "partially_supported" && !correction.subClauseVerified) {
        push(t("correctionSupportedPortion"), t("correctionNoSubClause"), "aw-row-note");
      }
      push(t("correctionWhy"), correction.reason);
      // The machine-readable code behind the status, shown alongside the prose so the
      // reader can see the two agree.
      if (correction.reasonCode) {
        push(t("correctionReasonCode"), reasonCodeLabel(correction.reasonCode), "aw-row-note");
      }
      push(t("correctionEvidence"), correction.supportingEvidenceIds.join(", "));
      if (correction.citationIds.length) {
        push(t("correctionCitations"), correction.citationIds.join(", "));
      } else {
        push(t("correctionCitations"), t("noSupportingCitation"), "aw-row-note");
      }
      push(t("correctionCorrectedWording"), correction.correctedClaim);
      push(t("correctionStatus"), verificationStatusLabel(correction.verificationStatus));
      details.append(...rows);
      // Clause-level results, when the backend verified the claim clause by clause.
      // Shown after the rows so a reader who wants to know why a portion was called
      // supported can see which fact was checked and against which evidence.
      if (correction.subclaims && correction.subclaims.length) {
        details.appendChild(subclaimList(correction.subclaims));
      }
    }

    /* Each subclaim is a fact the backend checked on its own, with its own status and
       its own evidence ids. Rendered read-only: the frontend does not re-derive a
       status, combine them, or infer anything the backend did not return. */
    function subclaimList(subclaims) {
      const wrapper = create("div", { className: "aw-subclaims" });
      wrapper.appendChild(
        create("div", { className: "aw-subclaims-title", text: t("correctionSubclauses") })
      );
      const list = create("ul", { className: "aw-subclaim-list" });
      subclaims.forEach((subclaim) => {
        const item = create("li", { className: "aw-subclaim" });
        item.appendChild(
          create("span", {
            className: `aw-status-chip aw-status-${safeClass(subclaim.verificationStatus)}`,
            text: verificationStatusLabel(subclaim.verificationStatus),
          })
        );
        item.appendChild(create("span", { className: "aw-subclaim-text", text: subclaim.text }));
        const evidenceIds = subclaim.supportingEvidenceIds.concat(subclaim.conflictingEvidenceIds);
        if (evidenceIds.length) {
          item.appendChild(
            create("span", {
              className: "aw-subclaim-evidence",
              text: evidenceIds.join(", "),
            })
          );
        }
        list.appendChild(item);
      });
      wrapper.appendChild(list);
      return wrapper;
    }

    /* Reason codes come from one backend definition. Unknown codes are shown as-is
       rather than dropped: a code the UI has no wording for is still information. */
    function reasonCodeLabel(code) {
      const key = `reasonCode_${String(code)}`;
      const label = t(key);
      return label === key ? String(code) : label;
    }

    /* What the evidence actually established, stated from the status. Never the claim
       text itself: repeating it here is what made unverified numbers look confirmed. */
    function verificationResultText(correction, status) {
      if (status === "supported") return correction.originalClaim;
      if (status === "partially_supported") {
        return correction.carriesNumerics ? t("correctionPartialNumbers") : t("correctionPartialGeneric");
      }
      // The backend's reason often quotes the very figures it is denying. That belongs in
      // the Reason row; the result row must stay a statement about verification, so no
      // unverified number can be read off a line labelled as a result.
      if (status === "conflicting") return t("correctionConflictingResult");
      return correction.carriesNumerics ? t("correctionNumbersNotVerified") : t("correctionNothingVerified");
    }

    function renderCitationsTab() {
      const vm = state.viewModel;
      replaceChildren(refs.citationsList);
      refs.citationFilter.value = citationFilter;
      refs.citationSearch.value = citationSearch;
      if (!vm) {
        refs.citationsList.appendChild(emptyBlock(t("noCitationReturned")));
        return;
      }
      const citations = filteredCitations(vm.citations);
      if (!citations.length) {
        refs.citationsList.appendChild(emptyBlock(t("noCitationMatches")));
        return;
      }
      citations.forEach((citation) => {
        const card = create("article", {
          className: `aw-citation-card aw-citation-${safeClass(citation.verificationStatus)}`,
          dataCitationId: citation.id,
        });
        const head = create("div", { className: "aw-citation-head" });
        head.append(
          create("strong", { text: citation.id }),
          create("span", { className: "aw-citation-status", text: verificationStatusLabel(citation.verificationStatus) }),
        );
        card.appendChild(head);
        card.append(
          citationRow(t("citationEvidenceId"), citation.evidenceId),
          citationRow(t("citationTitle"), citation.title),
          citationRow(t("citationSource"), citation.source || citation.journal),
          citationRow(t("citationAuthors"), citation.authors),
          citationRow(t("citationYear"), citation.year),
          citationRow(t("citationPmid"), citation.pmid || "-"),
          citationRow(t("citationDoi"), citation.doi || "-"),
          citationRow(t("citationUsedBy"), citation.usedByCorrectionIds.join(", ") || "-"),
          citationRow(t("citationIssue"), citationIssueLabel(citation.issue)),
        );
        if (citation.href) {
          const link = safeLink(citation.href, citation.pmid ? t("openPmid", { pmid: citation.pmid }) : citation.doi ? t("openDoi") : t("openSource"));
          link.className = "aw-link-button";
          card.appendChild(link);
        }
        card.addEventListener("click", () => highlightCitation(citation.id));
        refs.citationsList.appendChild(card);
      });
    }

    function renderRunDetailsTab() {
      const vm = state.viewModel;
      replaceChildren(refs.runDetails);
      if (!vm) {
        refs.runDetails.appendChild(emptyBlock(t("noRunDetails")));
        return;
      }
      const details = vm.runDetails;
      refs.runDetails.append(
        keyValueGrid([
          [t("runQueryId"), vm.queryId],
          [t("runStartTime"), details.startTime],
          [t("runEndTime"), details.endTime],
          [t("runTotalLatency"), Adapter.formatLatency(vm.latency.totalMs || vm.latency.observedMs)],
          [t("runProvider"), details.provider],
          [t("runModel"), details.model],
          [t("runEvidenceStatus"), evidenceStatusLabel(details.evidenceStatus)],
          [t("runConfidence"), vm.confidence === null ? "-" : vm.confidence],
          [t("runCorrectionPerformed"), booleanLabel(details.correctionPerformed)],
          [t("runRawPreserved"), booleanLabel(details.rawAnswerPreserved)],
          [t("runRetrievedEvidence"), details.retrievedEvidenceCount],
          [t("runUsableEvidence"), details.usableEvidenceCount],
        ]),
        stageEventList(details.stageEvents),
        notesBlock(t("warningsNotes"), details.warnings),
      );
      if (isDebugMode()) {
        const rawDetails = create("details", { className: "aw-debug-details" });
        rawDetails.append(
          create("summary", { text: t("viewRawResponse") }),
          create("pre", { text: JSON.stringify(vm.rawPayload, null, 2) }),
        );
        refs.runDetails.appendChild(rawDetails);
      }
    }

    function renderResponsivePanels() {
      refs.panelTabs.forEach((button) => {
        const active = button.dataset.panel === state.activePanel;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", active ? "true" : "false");
      });
      refs.workspacePanels.forEach((panel) => {
        panel.classList.toggle("aw-mobile-active", panel.dataset.panel === state.activePanel);
      });
    }

    // ───────────────────────────────────────────────── anchor_review 的历史三栏
    //
    // 带 `anchor_review` 的响应用历史 v39/v40 的 Ⓐ|Ⓑ|Ⓒ 显示，顶替工作台原来那三栏。
    // 顶替而不是并排：同一次运行的 Ⓐ/Ⓑ/Ⓒ 只该有一份，两套摆在一起会让人以为页面上
    // 是两次不同的核验。不带这个字段的旧响应完全走原有渲染。

    function rememberPanelToolsHome() {
      panelToolsHome.parent = refs.reviewPanelTools.parentNode;
      panelToolsHome.next = refs.reviewPanelTools.nextSibling;
    }

    // 「基座模型」下拉和「粘贴答案」按钮住在 A 框栏头里，但它们是给**下一次**运行用的。
    // 三栏模式下 A 框整个藏起来，所以把这一排搬到提问卡片，而不是跟着一起消失——
    // 否则换模型或改贴答案都得先刷新页面。
    function movePanelTools(intoQuestionCard) {
      if (!panelToolsHome.parent) return;
      if (intoQuestionCard) {
        if (refs.reviewPanelTools.parentNode !== refs.pasteRow) {
          // 插在推理模式开关**之前**，这一排才读成「粘贴 / 模型 / 推理模式 + 提示」：
          // 提示那行小字要留在最后，夹在两个控件中间会被当成它们的说明。
          refs.pasteRow.insertBefore(refs.reviewPanelTools, refs.reasoningControl);
        }
      } else if (refs.reviewPanelTools.parentNode !== panelToolsHome.parent) {
        panelToolsHome.parent.insertBefore(refs.reviewPanelTools, panelToolsHome.next);
      }
    }

    function currentReview() {
      if (!Review || !state.response) return null;
      return Review.normalizeReview(state.response.anchor_review);
    }

    function setReviewActive(on) {
      if (reviewActive === on) return;
      // 版面切换（旧工作台 ⇄ 三栏、提问卡片里搬进/搬出控件）前后，把提问卡片钉在屏幕上
      // 原来的位置：不依赖浏览器的滚动锚定（Safari 没有，Chrome 也会选错锚点）。
      const questionCard = refs.reviewSection.parentElement.querySelector(":scope > .aw-question-card");
      const before = questionCard ? questionCard.getBoundingClientRect().top : null;
      try {
        applyReviewActive(on);
      } finally {
        if (questionCard && before !== null && before < window.innerHeight && before > -questionCard.offsetHeight) {
          const shift = questionCard.getBoundingClientRect().top - before;
          if (Math.abs(shift) > 1) window.scrollBy(0, shift);
        }
      }
    }

    function applyReviewActive(on) {
      reviewActive = on;
      refs.reviewSection.hidden = !on;
      refs.workbench.hidden = on;
      // 三栏模式照复现版的版面：提问框下面直接是 Ⓐ/Ⓑ/Ⓒ。旧工作台的状态汇总、框架检查、
      // 关键校正、临床代价这几块整体让位（用户 2026-10-10：「隐藏，参考复现那个设计」）。
      // 用根节点上的一个 class 交给 CSS 隐藏，而不是逐个改 hidden：它们各自的渲染函数
      // 会按内容重设 hidden，逐个改会在下一次重画时被翻回来。
      refs.reviewSection.parentElement.classList.toggle("aw-review-mode", on);
      movePanelTools(on);
      // 粘贴区的落点取决于 A 框在不在：在三栏模式下它得待在提问卡片里。
      movePasteInto(pasteModeOn());
    }

    // 段落结构 → DOM。anchor-review.js 不产出 HTML 字符串，所以这里全部走
    // createElement / textContent：正文是模型写的，不该有任何一步把它当标记解析。
    const REVIEW_SEGMENT_TAG = {
      bold: "b", italic: "i", hr: "hr",
      mark: "mark", del: "del", ins: "ins", note: "span", up: "span", hl: "span",
    };
    // class 与 title 照搬历史 build_demo_v6.py 的 `_render_marks_in_prose`。
    const REVIEW_SEGMENT_CLASS = {
      del: "diff-del", ins: "diff-add", note: "diff-note", up: "diff-up", hl: "diff-hl",
      hr: "v7-rule",
    };
    const REVIEW_SEGMENT_TITLE = {
      del: "Anchor deleted (LLM original wrong-text)",
      ins: "Anchor added / replacement (green)",
      note: "Anchor note",
      up: "Evidence tier upgrade",
      hl: "Key data",
    };

    function appendReviewSegments(parent, segments, idPrefix) {
      (segments || []).forEach((segment) => {
        if (segment.kind === "br") {
          parent.appendChild(create("br"));
          return;
        }
        if(segment.kind==="multi"){
          const sup=create("sup",{className:"refmark"});
          for(const tok of segment.label.split(/(\d+)/)){
            if(segment.valid.has(Number(tok))){
              const a=create("a",{text:tok});a.href="#"+idPrefix+"-"+tok;
              a.onclick=()=>{refs.reviewReferences.open=true};sup.appendChild(a)
            }else sup.appendChild(document.createTextNode(tok))
          }
          parent.appendChild(sup);return
        }
        if (segment.kind === "ref") {
          const sup = create("sup", { className: "refmark" });
          const link = create("a", { text: `[${segment.n}]` });
          link.addEventListener("click",()=>{refs.reviewReferences.open=true});
          link.setAttribute("href","#"+idPrefix+"-"+segment.n);
          sup.appendChild(link);
          parent.appendChild(sup);
          return;
        }
        if (segment.kind === "text") {
          appendText(parent, segment.text);
          return;
        }
        const tagName = REVIEW_SEGMENT_TAG[segment.kind];
        if (!tagName) {
          // 认不出的段落类型照常把文字显示出来，但不给它任何样式：丢掉正文比画错颜色更糟。
          appendText(parent, segment.text || "");
          appendReviewSegments(parent, segment.children, idPrefix);
          return;
        }
        const element = create(tagName, {
          className: REVIEW_SEGMENT_CLASS[segment.kind],
          title: REVIEW_SEGMENT_TITLE[segment.kind],
        });
        if (segment.text !== undefined) appendText(element, segment.text);
        appendReviewSegments(element, segment.children, idPrefix);
        parent.appendChild(element);
      });
    }

    function renderReviewProse(container, segments, idPrefix) {
      replaceChildren(container);
      appendReviewSegments(container, segments, idPrefix);
    }

    function renderReviewCards(cards, completed) {
      replaceChildren(refs.reviewCards);
      if (!cards.length) {
        // 校正没跑完时没有卡片，不等于「无需校正」—— 那句话会把一次失败说成一次通过。
        if (!completed) {
          refs.reviewCards.appendChild(create("div", {
            className: "v7-audit-note",
            text: t("reviewCardsUnavailable"),
          }));
          return;
        }
        refs.reviewCards.appendChild(create("div", { className: "clean", text: `✓ ${t("reviewNoCards")}` }));
        return;
      }
      cards.forEach((card) => {
        const color = Review.severityColor(card.severity);
        const element = create("div", { className: "card" });
        // severity 的三色是历史的语义编码（实质错误红 / 中度琥珀 / 确认灰），而且它是
        // 数据，不是样式表里的固定搭配，所以照历史写成 inline。
        element.style.borderLeftColor = color;
        // 标签是矫正模型写的，不走 data-i18n：EN 界面取 tag_en（见 Review.cardTag）。
        const tag = create("div", { className: "c-tag", text: Review.cardTag(card, currentUiLanguage) });
        tag.style.background = color;
        element.appendChild(tag);
        [["🔴", t("reviewCardSaid"), card.said],
         ["✅", t("reviewCardVerified"), card.verified],
         ["💡", t("reviewCardWhy"), card.why]].forEach(([icon, label, body]) => {
          const row = create("div", { className: "c-row" });
          row.appendChild(create("span", { className: "c-ico", text: icon }));
          const cell = create("div");
          cell.appendChild(create("b", { text: label }));
          const current=state.response?.anchor_review;
          if(CitationTrail.applied(current)&&current.citation_lineage.keep_original!==false&&label!==t("reviewCardSaid"))
            appendReviewSegments(cell,Review.parseClean(body,current.references),"awv7-ref-"+safeClass(state.response.query_id));
          else appendText(cell,body);
          row.appendChild(cell);
          element.appendChild(row);
        });
        refs.reviewCards.appendChild(element);
      });
    }

    function renderReviewCitationChecks(rows) {
      replaceChildren(refs.reviewCitations);
      if (!rows.length) {
        refs.reviewCitations.appendChild(create("div", {
          className: "v7-audit-note",
          text: t("reviewNoCitationChecks"),
        }));
        return;
      }
      const table = create("table", { className: "ctab" });
      const body = create("tbody");
      rows.forEach((row) => {
        const tr = create("tr");
        const cit = create("td", { className: "ct-cit" });
        const citLabel = row.cit || (row.pmid ? `PMID ${row.pmid}` : "-");
        const href = Review.pubmedHref(row.pmid);
        if (href) {
          cit.appendChild(safeLink(href, citLabel));
        } else {
          appendText(cit, citLabel);
        }
        tr.appendChild(cit);
        tr.appendChild(create("td", { text: row.claimed }));
        const verdict = create("td");
        // 判定文字由后端程序写死（中英两份）。EN 界面取 verdict_text_en。
        const verdictLabel = Review.verdictText(row, currentUiLanguage);
        const pill = create("span", { className: "vpill", text: verdictLabel || row.verdict || "-" });
        pill.style.background = Review.verdictColor(row.verdict);
        verdict.appendChild(pill);
        if (row.actual) appendText(verdict, ` ${row.actual}`);
        tr.appendChild(verdict);
        body.appendChild(tr);
      });
      table.appendChild(body);
      refs.reviewCitations.appendChild(table);
    }

    function renderReviewReferences(references, idPrefix) {
      replaceChildren(refs.reviewReferences);
      refs.reviewReferences.hidden = !references.length;
      if (!references.length) return;
      refs.reviewReferences.appendChild(create("summary", {
        className: "refs-h",
        text: `📚 ${t("reviewReferences", { count: references.length })}`,
      }));
      const list = create("ol", { className: "reflist" });
      const sourceLabels = { a_original:currentUiLanguage==="zh"?"沿用原答引用，主张须另核":"Retained from A. Check claim support separately.", kb: t("reviewSourceKb"), llm_verified: t("reviewSourceVerified") };
      references.forEach((ref) => {
        const item = create("li");
        // 正文里的引用上标就是链到这个 id 的；:target 让被点到的那一条高亮。
        item.id = `${idPrefix}-${ref.n}`;
        item.appendChild(create("span", { className: "ref-num", text: `[${ref.n}]` }));
        appendText(item, ` ${ref.vancouver}`);
        const href = Review.pubmedHref(ref.pmid);
        if (href) {
          appendText(item, " · ");
          item.appendChild(safeLink(href, `PMID ${ref.pmid}`));
        }
        const label = ref.source==="a_original" ? CitationTrail.source(state.response?.anchor_review,ref.n,currentUiLanguage==="zh") : sourceLabels[ref.source] || ref.source;
        if (label) {
          appendText(item, " · ");
          item.appendChild(create("span", { className: "ref-tier", text: label }));
        }
        list.appendChild(item);
      });
      refs.reviewReferences.appendChild(list);
    }

    // Ⓐ 一到就把三栏摆出来，而不是等 final：Ⓐ 栏放正在写出来的原话，Ⓑ/Ⓒ 占位。
    // 只在跑着的时候算——跑完或失败后，三栏在不在由响应里有没有 anchor_review 决定。
    function reviewPreviewOn() {
      if (!Review) return false;
      // 一提交就切到三栏骨架，而不是等 A 的第一段文字：那段等待从 1.5 秒到 30 秒不等，
      // 等到中途才把旧工作台整块换成三栏，正在往下看的人会觉得页面跳走了
      // （用户 2026-10-11：「提问后页面会向下跳转」）。现在版面只在点下去的那一刻变一次。
      return state.status === "running";
    }

    // 占位状态下 Ⓑ/Ⓒ 的正式内容全部让位：那三段（修订/净版、校正卡、引用核验）此刻
    // 一个都还不存在，摆着空容器只会让人以为后端返回了空的校正。
    function setReviewPending(on) {
      reviewPending = on;
      refs.reviewPendingB.hidden = !on;
      refs.reviewPendingC.hidden = !on;
      refs.reviewCorr.hidden = on;
      refs.reviewAuditContent.hidden = on;
      // 还没有校正稿，「修订 ⇄ 净版」切过去两边都是空的。
      refs.reviewSlide.hidden = on;
      // 这一次还没跑完，工作流的运行记录里也还没有它。
      if (on) refs.reviewLog.hidden = true;
      if (!on) {
        // 文字留着的话，切界面语言后它既不会重画、也没人会去画它：下一次占位一亮，
        // 屏幕上先闪一下上一次那句（而且是上一次那个语言的）「正在矫正」。
        [refs.reviewPendingB, refs.reviewPendingC].forEach((host) => {
          const step = host.querySelector(".v7-pending-step");
          if (step) step.textContent = "";
        });
        return;
      }
      refs.reviewIncomplete.hidden = true;
      refs.reviewReferences.hidden = true;
    }

    function reviewProgressLabel() {
      if (state.livePhase === "retrieval") return t("reviewProgressRetrieval");
      if (state.livePhase === "ncbi") return t("reviewProgressCitations");
      if (state.livePhase === "correction") return t("reviewProgressCorrection");
      // 2026-11-24：A 还在写时，后端已在后台检索（线上 13:58 起先行检索）。原来这段时间一直显示「正在启动核验流程」，
      // 看起来像卡住了（用户："Yes, change it"）。完整的 raw_answer 到了才换回原来那句。
      if (!state.rawAnswer) return t("reviewProgressWaitingA");
      return t("reviewProgressStarting");
    }

    // 占位块的结构写在 index.html 里（标题走 data-i18n），这里只刷当前步骤那一行。
    // 每个 delta 都重建一次节点的话，骨架动画会跟着一次次从头开始闪。
    function renderReviewProgress() {
      const label = reviewProgressLabel();
      [refs.reviewPendingB, refs.reviewPendingC].forEach((host) => {
        const step = host.querySelector(".v7-pending-step");
        if (step) step.textContent = label;
      });
    }

    // Ⓐ 栏标题照复现版「未矫正 · {模型} 原话」，但模型用清单里的显示名（Claude Sonnet 5.5、
    // GPT-5.2…），不是内部 id；粘贴的答案单独一套标题（2026-10-11：现在可选多个原始回答模型）。
    function modelDisplayName(modelId) {
      const id = String(modelId || "");
      if (!id) return "";
      const entry = modelCatalog && Array.isArray(modelCatalog.models)
        ? modelCatalog.models.find((model) => model.id === id)
        : null;
      return entry && entry.label ? entry.label : id;
    }

    // 完整的 raw_answer 到之前不点名模型（流里的 delta 只有文字，拿下拉框去猜在粘贴模式下
    // 就是错的），所以流式期间是「原回答」，A 一写完就换成具体的模型名（标题里去掉开头的 "Claude "）。
    function reviewTitleForA(rawAnswer) {
      if (rawAnswer && (rawAnswer.model === "pasted" || rawAnswer.provider === "pasted")) {
        return t("reviewTitleAPasted");
      }
      if (rawAnswer && rawAnswer.model) {
        return t("reviewTitleA", { model: modelDisplayName(rawAnswer.model).replace(/^Claude\s+/, "") });
      }
      return t("reviewTitleAUnknownModel");
    }

    // Ⓑ 栏头「运行记录 ↗」打开工作流系统里这一次运行的完整记录（2026-11-23 用户："B这里上边加一个按钮
    // 点进去就可以看到本次的一系列记录啥的 就是我们工作流系统里的那个历史记录"）。运行记录按 live:<query_id>
    // 收录；预置演示是回放（prepared_replay），后端没跑过，记录里没有，就不摆。
    const WORKFLOW_RUN_URL = "https://review.882498.xyz/workflow/?run=";
    function updateRunLogLink(response) {
      const queryId = response && response.query_id;
      const real = Boolean(queryId) && !response.prepared_replay;
      refs.reviewLog.hidden = !real;
      refs.reviewLog.href = real ? WORKFLOW_RUN_URL + encodeURIComponent("live:" + queryId) : "#";
    }

    function renderReviewPreview() {
      setReviewPending(true);
      // 模型名要等完整的 raw_answer 才知道（流里的 delta 只有文字），在那之前用
      // 不点名模型的那套标题，而不是拿下拉框里选的那个去猜。
      refs.reviewTitleA.textContent = reviewTitleForA(state.rawAnswer);
      // 和 final 之后同一条路径：解析成段落结构 → createElement/textContent。
      // 第二个参数是空的 a_marks —— 高亮哪一句要等 Ⓒ 栏的核验结果。
      renderReviewProse(refs.reviewTextA, Review.parseAnswer(State.liveAnswerText(state), []), "awv7-ref-live");
      if (!state.rawAnswer && !State.liveAnswerText(state)) {
        refs.reviewTextA.appendChild(create("p", { className: "v7-waiting", text: t("reviewWaitingA") }));
      }
      if (!state.rawAnswer) {
        const caret = create("span", { className: "v7-stream-caret" });
        caret.setAttribute("aria-label", t("reviewStreamingAria"));
        refs.reviewTextA.appendChild(caret);
      }
      renderReviewProgress();
      window.setTimeout(equalizeReviewColumns, 0);
    }

    function renderAnchorReview() {
      document.getElementById("citationTrailView")?.remove();
      const original=state.response?.anchor_review;
      const mapped=CitationTrail.applied(original)&&original.citation_lineage.keep_original!==false;

      const review = currentReview();
      if (!review && reviewPreviewOn()) {
        setReviewActive(true);
        renderReviewPreview();
        return;
      }
      setReviewActive(Boolean(review));
      updateRunLogLink(state.response);
      // 占位要撤干净，不管接下来画不画三栏：留着它，下一次运行一开始屏幕上就会先闪
      // 一下上一次的「正在核验…」。
      setReviewPending(false);
      if (!review) return;

      const idPrefix = `awv7-ref-${safeClass(state.response && state.response.query_id)}`;

      // Ⓐ 栏点名的是**写出这段原话的**模型，也就是 raw_answer 里的那个。
      // anchor_review.model 是 Anchor 的校正模型（合约里的 LLM_REVIEW_MODEL），
      // 拿它当 Ⓐ 的标题，就等于说校正模型写了被校正的那段话。
      refs.reviewTitleA.textContent = reviewTitleForA(state.response && state.response.raw_answer);
      renderReviewProse(refs.reviewTextA, Review.parseAnswer(review.aText, review.aMarks), idPrefix);

      // 校正未完成时 b_track/b_clean 就是 A 原文（照约定），所以两个视图照常渲染，
      // 只在 Ⓑ 栏顶部说清这不是一份校正稿，以及为什么。
      refs.reviewIncomplete.hidden = review.completed;
      replaceChildren(refs.reviewIncomplete);
      if (!review.completed) {
        refs.reviewIncomplete.appendChild(create("b", { text: t("reviewIncomplete") }));
        const reason = Review.incompleteReason(review, currentUiLanguage) || t("reviewIncompleteNoReason");
        appendText(refs.reviewIncomplete, ` · ${reason}`);
      }

      renderReviewProse(refs.reviewTrackView, Review.parseTrack(review.bTrack, review.references,mapped), idPrefix);
      renderReviewProse(refs.reviewCleanView, Review.parseClean(review.bClean, review.references,mapped), idPrefix);
      renderReviewReferences(review.references, idPrefix);
      // 2026-12-08：页面不再显示「原答引用与终稿编号」「本次英文校正规则」和沿用编号提示，导出照旧完整。
      const trail=original?CitationTrail.relocationHtml(original,currentUiLanguage==="zh",false):"";
      if(trail){
        const box=document.createElement("div");box.id="citationTrailView";
        box.innerHTML=trail;
        refs.reviewReferences.after(box)
      }
      renderReviewCards(review.cards, review.completed);
      renderReviewCitationChecks(review.citationChecks);

      applyReviewView();
    }

    function applyReviewView() {
      refs.reviewColumnB.classList.toggle("show-clean", refs.reviewSwitch.checked);
      // 修订版与净版长度不同，切过去就得重新对齐等高。
      window.setTimeout(equalizeReviewColumns, 0);
    }

    // 三栏等高：对到**最高**那一栏，上限视口的 82%、下限 460px。窄过 1100px 时退成
    // 单列，这时让每栏取自然高度。
    //
    // 历史 v7EqualizeCols 对的是**最短**那一栏。那份页面三栏是预渲染的、长度相当；
    // 这里不是：校正未完成时 Ⓒ 栏只有一句话，于是三栏一起被压到下限 460px，长出来的
    // Ⓐ 大半藏在栏内滚动里，而 Mac 的悬浮滚动条平时不显示 —— 屏幕上看起来就是
    // 「A 框显示不全」（用户 2026-10-11）。实测一次正常运行：A 750px 恰好是最短的，
    // B 被藏 271px、C 被藏 298px。
    const REVIEW_MIN_HEIGHT = 460;
    const REVIEW_VIEWPORT_SHARE = 0.82;

    function reviewScrollHint(body) {
      return body.parentElement ? body.parentElement.querySelector(".v7-col-more") : null;
    }

    // 只有真的超过上限的那一栏才滚，并且底部挂一条渐隐和一句「向下滚动查看更多」：
    // 不说一声的话，被截断的那一半看起来就是没显示出来。滚到底就把提示撤掉。
    function updateReviewScrollHint(body) {
      const hint = reviewScrollHint(body);
      if (!hint) return;
      // 按实际有没有藏着的内容判断，而不是看量高那一刻打的 class：内容事后长出来时
      // 提示也要跟着出现。只在三栏对齐生效时显示（单列、占位期间没有固定高度）。
      const scrollable = body.scrollHeight - body.clientHeight;
      hint.hidden = !body.style.height || scrollable <= 2 || body.scrollTop >= scrollable - 2;
    }

    function equalizeReviewColumns() {
      const bodies = refs.reviewColumnBodies;
      if (!bodies.length) return;
      bodies.forEach((body) => {
        body.style.height = "";
        body.style.overflowY = "";
        body.classList.remove("v7-col-scroll");
        updateReviewScrollHint(body);
      });
      // 占位期间不对齐：Ⓑ/Ⓒ 还是占位块，这时候定下来的高度和一会儿的正文没关系，
      // 而这段时间屏幕上唯一在动的就是正在生成的 Ⓐ。
      if (!reviewActive || reviewPending || window.innerWidth <= 1100 || bodies.length < 2) return;
      const tallest = bodies.reduce((max, body) => Math.max(max, body.scrollHeight), 0);
      const cap = Math.round(window.innerHeight * REVIEW_VIEWPORT_SHARE);
      const height = Math.max(REVIEW_MIN_HEIGHT, Math.min(tallest, cap));
      bodies.forEach((body) => {
        body.style.height = `${height}px`;
        // 装得下的栏多出来的高度留白。不用 hidden：量高之后内容还可能再长一点（网页字体
        // 加载完、文字重新折行），hidden 会把多出来的那一截直接切掉且滚不到——线上
        // 2026-10-11 实测 Ⓑ 被切掉 23px。auto 在装得下时不出滚动条，长出来了就能滚。
        const overflows = body.scrollHeight > height + 1;
        body.style.overflowY = overflows ? "scroll" : "auto";
        body.classList.toggle("v7-col-scroll", overflows);
        updateReviewScrollHint(body);
      });
    }

    function renderSettingsStatus() {
      replaceChildren(refs.settingsStatus);
      refs.settingsStatus.appendChild(create("p", {
        className: `aw-settings-state aw-settings-${connection.status}`,
        text: t("connectionPrefix", { status: connectionLabel(connection.status) }),
      }));
      if (connection.error) {
        refs.settingsStatus.appendChild(create("p", { className: "aw-error-text", text: connection.error.message }));
      }
      const deps = connection.dependencies || {};
      const list = create("div", { className: "aw-dependency-grid" });
      ["database", "retrieval", "llm", "configuration"].forEach((key) => {
        list.appendChild(create("span", { className: "aw-dependency-chip", text: `${dependencyLabel(key)}: ${dependencyStatusLabel(deps[key])}` }));
      });
      refs.settingsStatus.appendChild(list);
    }

    function renderSettingsMessage(message, type) {
      refs.settingsMessage.className = `aw-settings-message aw-settings-message-${type || "ok"}`;
      refs.settingsMessage.textContent = message;
      refs.settingsMessage.hidden = false;
    }

    function renderInlineError(message) {
      refs.errorBox.hidden = false;
      refs.errorBox.textContent = message || t("requestFailed");
    }

    function clearInlineError() {
      refs.errorBox.hidden = true;
      refs.errorBox.textContent = "";
    }

    function statusText() {
      if (state.status === "idle") return t("idle");
      if (state.status === "running") return t("serverProcessing");
      if (state.notice) return t(state.notice);
      if (state.status === "failed" && state.error) return `${state.error.code || "FAILED"}: ${localizedErrorMessage(state.error) || t("failedFallback")}`;
      return state.status;
    }

    function copyCurrent(kind) {
      const vm = state.viewModel;
      if (kind === "raw") return copyValue(vm && vm.rawAnswer ? vm.rawAnswer.text : "", t("rawCopied"));
      if (kind === "corrected") return copyValue(vm && vm.correctedAnswer ? vm.correctedAnswer.text : "", t("correctedCopied"));
      if (kind === "queryId") return copyValue(vm ? vm.queryId : "", t("queryIdCopied"));
      if (kind === "runDetails") return copyValue(vm ? JSON.stringify(Exporter.buildAuditJson(vm).run_details, null, 2) : "", t("runDetailsCopied"));
      if (kind === "keyCorrections") {
        const text = vm && vm.keyCorrections.length
          ? vm.keyCorrections.map((item) => `${item.category} (${item.severity}): ${item.summary} [${claimLabel(item.claimId)}]`).join("\n")
          : t("materialCorrectionFallback");
        return copyValue(text, t("keyCorrectionsCopied"));
      }
      return Promise.resolve(false);
    }

    async function copyValue(value, successMessage) {
      const text = String(value || "").trim();
      if (!text) {
        showToast(t("nothingToCopy"));
        return false;
      }
      let ok = false;
      try {
        ok = await Exporter.copyText(text);
      } catch (_error) {
        ok = false;
      }
      showToast(ok ? successMessage : t("copyUnavailable"));
      return ok;
    }

    function exportMarkdown() {
      const vm = state.viewModel;
      if (!vm) {
        showToast(t("runBeforeExport"));
        return;
      }
      const report=Exporter.buildMarkdownReport(vm);
      const mappedReport=CitationTrail.markdown(state.response?.anchor_review,currentUiLanguage==="zh");
      const locationReport=CitationTrail.relocationMarkdown(state.response?.anchor_review,currentUiLanguage==="zh");
      const text=(mappedReport ? report.split("\n## Raw Answer\n")[0]+"\n"+mappedReport+
        "\n## Run Metadata\n"+report.split("\n## Run Metadata\n").at(-1) : report)+(locationReport?"\n\n"+locationReport:"");
      const filename = Exporter.makeReportFilename(vm, "md");
      Exporter.downloadText(filename, text, "text/markdown;charset=utf-8");
      showToast(t("markdownExported"));
    }

    function exportJson() {
      const vm = state.viewModel;
      if (!vm) {
        showToast(t("runBeforeExport"));
        return;
      }
      const audit=Exporter.buildAuditJson(vm);
      const ar=state.response?.anchor_review;
      const text=JSON.stringify(ar?.citation_lineage || CitationTrail.relocated(ar).length || CitationTrail.policyFields(ar,true).length?{...audit,anchor_review:ar}:audit,null,2);
      const filename = Exporter.makeReportFilename(vm, "json");
      Exporter.downloadText(filename, text, "application/json;charset=utf-8");
      showToast(t("auditJsonExported"));
    }


    /* Section 3.6. selectedClaimId was already stored by the state machine but nothing
       ever read it, so selecting a claim left no visible trace in any panel. One
       selection now drives A, B and C together, and Previous/Next walk the same order
       the corrections list is sorted in. */
    function navigableClaims() {
      const vm = state.viewModel;
      if (!vm) return [];
      return vm.claims.slice().sort((a, b) => byClaimOrder(a.id, b.id));
    }

    function applyClaimSelection() {
      const claimId = state.selectedClaimId;
      root.querySelectorAll(".aw-is-selected").forEach((node) => node.classList.remove("aw-is-selected"));
      root.querySelectorAll("[data-claim-id]").forEach((node) => {
        node.setAttribute("aria-current", "false");
      });
      if (claimId) {
        root.querySelectorAll(`[data-claim-id="${cssEscape(claimId)}"]`).forEach((node) => {
          node.classList.add("aw-is-selected");
          node.setAttribute("aria-current", "true");
        });
      }
      renderClaimPosition();
    }

    function renderClaimPosition() {
      const claims = navigableClaims();
      const index = claims.findIndex((claim) => claim.id === state.selectedClaimId);
      // With nothing selected yet, Next must still be able to enter the list at claim 1.
      refs.prevClaimButton.disabled = claims.length === 0 || index <= 0;
      refs.nextClaimButton.disabled = claims.length === 0 || index >= claims.length - 1;
      refs.claimPosition.textContent = index < 0
        ? (claims.length ? t("noClaimSelected") : "-")
        : t("claimPosition", { index: index + 1, total: claims.length });
    }

    function stepClaim(delta) {
      const claims = navigableClaims();
      if (!claims.length) return;
      const index = claims.findIndex((claim) => claim.id === state.selectedClaimId);
      const nextIndex = index < 0 ? (delta > 0 ? 0 : claims.length - 1) : index + delta;
      if (nextIndex < 0 || nextIndex >= claims.length) return;
      focusByClaimOnly(claims[nextIndex].id);
    }

    /* The corrected answer marks the same claim ids, so scrolling B is the same lookup. */
    function revealInCorrectedPanel(claimId) {
      if (!claimId) return;
      const marker = refs.correctedText.querySelector(`[data-claim-id="${cssEscape(claimId)}"]`);
      if (!marker) return;
      marker.scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
      marker.classList.add("aw-focus-pulse");
      window.setTimeout(() => marker.classList.remove("aw-focus-pulse"), 1200);
    }

    function focusCorrection(correctionId, claimId) {
      state = State.setActivePanel(state, "audit");
      state = State.setAuditTab(state, "corrections");
      state = State.selectClaim(state, claimId || null);
      renderResponsivePanels();
      renderAuditTabs();
      const selector = correctionId
        ? `[data-correction-id="${cssEscape(correctionId)}"]`
        : `[data-claim-id="${cssEscape(claimId)}"]`;
      const card = refs.correctionsList.querySelector(selector);
      if (card) {
        card.open = true;
        card.scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
        card.classList.add("aw-focus-pulse");
        window.setTimeout(() => card.classList.remove("aw-focus-pulse"), 1200);
      }
      highlightLinked(claimId, correctionId);
      applyClaimSelection();
      revealInCorrectedPanel(claimId);
    }

    /* Selection coming from the C panel. It must not re-scroll C to itself, which is
       what makes the page jump when a reader is already reading the card. */
    function selectClaimFromAudit(claimId, correctionId) {
      state = State.selectClaim(state, claimId || null);
      highlightLinked(claimId, correctionId);
      applyClaimSelection();
      revealInCorrectedPanel(claimId);
    }

    function focusByClaimOnly(claimId) {
      const vm = state.viewModel;
      const correction = vm && vm.corrections.find((item) => item.claimId === claimId);
      focusCorrection(correction && correction.id, claimId);
    }

    function focusCitation(citationId) {
      state = State.selectCitation(state, citationId);
      renderResponsivePanels();
      renderAuditTabs();
      highlightCitation(citationId);
    }

    function highlightLinked(claimId, correctionId) {
      root.querySelectorAll(".aw-is-linked").forEach((node) => node.classList.remove("aw-is-linked"));
      if (claimId) {
        root.querySelectorAll(`[data-claim-id="${cssEscape(claimId)}"]`).forEach((node) => node.classList.add("aw-is-linked"));
      }
      if (correctionId) {
        root.querySelectorAll(`[data-correction-id="${cssEscape(correctionId)}"]`).forEach((node) => node.classList.add("aw-is-linked"));
      }
    }

    function highlightCitation(citationId) {
      root.querySelectorAll(".aw-is-linked").forEach((node) => node.classList.remove("aw-is-linked"));
      root.querySelectorAll(`[data-citation-id="${cssEscape(citationId)}"]`).forEach((node) => node.classList.add("aw-is-linked"));
      const card = refs.citationsList.querySelector(`[data-citation-id="${cssEscape(citationId)}"]`);
      if (card) {
        card.scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
      }
    }

    function setCorrectionCardsOpen(open) {
      refs.correctionsList.querySelectorAll("details").forEach((details) => {
        details.open = open;
      });
    }

    function filteredCorrections(corrections) {
      return corrections.filter((correction) => {
        if (correctionCategory !== "all" && correction.category !== correctionCategory) return false;
        if (correctionStatus !== "all" && correction.verificationStatus !== correctionStatus) return false;
        if (correctionSearch) {
          const haystack = [
            correction.id,
            correction.claimId,
            correction.category,
            correction.originalClaim,
            correction.correctedClaim,
            correction.reason,
            correction.verificationStatus,
          ].join(" ").toLowerCase();
          if (!haystack.includes(correctionSearch)) return false;
        }
        return true;
      });
    }

    function filteredCitations(citations) {
      return citations.filter((citation) => {
        if (citationFilter === "problematic" && citation.verificationStatus === "verified") return false;
        if (citationFilter === "corrected" && !citation.usedInCorrectedAnswer) return false;
        if (citationSearch) {
          const haystack = [
            citation.id,
            citation.evidenceId,
            citation.pmid,
            citation.doi,
            citation.title,
            citation.source,
            citation.usedByCorrectionIds.join(" "),
          ].join(" ").toLowerCase();
          if (!haystack.includes(citationSearch)) return false;
        }
        return true;
      });
    }

    function showToast(message) {
      refs.toast.textContent = message;
      refs.toast.hidden = false;
      window.clearTimeout(refs.toastTimer);
      refs.toastTimer = window.setTimeout(() => {
        refs.toast.hidden = true;
      }, 2200);
    }

    function initialApiBase() {
      const queryBase = new URLSearchParams(window.location.search).get("api");
      const globalBase = window.ANCHOR_API_BASE_URL;
      const storedBase = safeLocalStorageGet(Api.API_STORAGE_KEY);
      return Api.normalizeApiBase(queryBase || globalBase || storedBase || Api.DEFAULT_API_BASE_URL);
    }
  }

  function collectRefs(root) {
    return {
      form: required(root, "#aw-question-form"),
      questionInput: required(root, "#aw-question"),
      runButton: required(root, "#aw-run"),
      clearButton: required(root, "#aw-clear"),
      copyQuestionButton: required(root, "#aw-copy-question"),
      retryButton: required(root, "#aw-retry"),
      cancelButton: required(root, "#aw-cancel"),
      statusText: required(root, "#aw-status-text"),
      errorBox: required(root, "#aw-error"),
      taskTitle: required(root, "#aw-task-title"),
      topicTag: required(root, "#aw-topic-tag"),
      modelTag: required(root, "#aw-model-tag"),
      modelSelect: required(root, "#aw-model"),
      reasoningControl: required(root, "#aw-reasoning-control"),
      reasoningSwitch: required(root, "#aw-reasoning"),
      reasoningHint: required(root, "#aw-reasoning-hint"),
      pasteHere: required(root, "#aw-paste-here"),
      rawText: required(root, "#aw-raw-text"),
      modelNote: required(root, "#aw-model-note"),
      pasteWrap: required(root, "#aw-paste-wrap"),
      pasteInput: required(root, "#aw-paste"),
      productBar: required(root, ".aw-product-bar"),
      connectionBadge: required(root, "#aw-connection"),
      apiHost: required(root, "#aw-api-host"),
      settingsButton: required(root, "#aw-settings-button"),
      settingsPanel: required(root, "#aw-settings-panel"),
      settingsBackdrop: required(root, "#aw-settings-backdrop"),
      settingsCloseButton: required(root, "#aw-settings-close"),
      apiBaseInput: required(root, "#aw-api-base"),
      saveApiButton: required(root, "#aw-save-api"),
      resetApiButton: required(root, "#aw-reset-api"),
      testConnectionButton: required(root, "#aw-test-connection"),
      settingsStatus: required(root, "#aw-settings-status"),
      settingsMessage: required(root, "#aw-settings-message"),
      exportWrap: required(root, "#aw-export-wrap"),
      exportButton: required(root, "#aw-export-button"),
      exportMenu: required(root, "#aw-export-menu"),
      exportMarkdownButton: required(root, "#aw-export-markdown"),
      exportJsonButton: required(root, "#aw-export-json"),
      copyKeyCorrectionsButton: required(root, "#aw-copy-key-corrections"),
      copyQueryIdButton: required(root, "#aw-copy-query-id"),
      copyRunDetailsButton: required(root, "#aw-copy-run-details"),
      copyQueryIdPanelButton: required(root, "#aw-copy-query-id-panel"),
      copyRunDetailsPanelButton: required(root, "#aw-copy-run-details-panel"),
      downloadAuditJsonButton: required(root, "#aw-download-audit-json"),
      pipeline: required(root, "#aw-pipeline"),
      summaryGrid: required(root, "#aw-summary-grid"),
      frameworkChecks: required(root, "#aw-framework-checks"),
      clinicalImpact: required(root, "#aw-clinical-impact"),
      keyCorrections: required(root, "#aw-key-corrections"),
      aboutButton: required(root, "#aw-about-button"),
      aboutSection: required(root, "#aw-about"),
      langButtons: Array.from(root.querySelectorAll(".aw-lang-button")),
      readGuideCards: Array.from(root.querySelectorAll(".aw-read-card")),
      panelTabs: Array.from(root.querySelectorAll(".aw-panel-tab")),
      workspacePanels: Array.from(root.querySelectorAll(".aw-workspace-panel")),
      rawMeta: required(root, "#aw-raw-meta"),
      rawProvider: required(root, "#aw-raw-provider"),
      rawModel: required(root, "#aw-raw-model"),
      rawVerification: required(root, "#aw-raw-verification"),
      rawText: required(root, "#aw-raw-text"),
      copyRawButton: required(root, "#aw-copy-raw"),
      correctedEvidence: required(root, "#aw-corrected-evidence"),
      correctedConfidence: required(root, "#aw-corrected-confidence"),
      confidenceWrap: required(root, "#aw-confidence-wrap"),
      prevClaimButton: required(root, "#aw-prev-claim"),
      nextClaimButton: required(root, "#aw-next-claim"),
      claimPosition: required(root, "#aw-claim-position"),
      correctedText: required(root, "#aw-corrected-text"),
      correctedReferences: required(root, "#aw-corrected-references"),
      correctedModeButtons: Array.from(root.querySelectorAll(".aw-mode-button")),
      correctedModeSwitch: root.querySelector(".aw-switch"),
      copyCorrectedButton: required(root, "#aw-copy-corrected"),
      auditTabs: Array.from(root.querySelectorAll(".aw-audit-tab")),
      auditPanels: Array.from(root.querySelectorAll(".aw-audit-panel")),
      correctionsSummary: required(root, "#aw-corrections-summary"),
      correctionsList: required(root, "#aw-corrections-list"),
      expandAllCorrections: required(root, "#aw-expand-corrections"),
      collapseAllCorrections: required(root, "#aw-collapse-corrections"),
      correctionCategoryFilter: required(root, "#aw-correction-category-filter"),
      correctionStatusFilter: required(root, "#aw-correction-status-filter"),
      correctionSearch: required(root, "#aw-correction-search"),
      citationFilter: required(root, "#aw-citation-filter"),
      citationSearch: required(root, "#aw-citation-search"),
      citationsList: required(root, "#aw-citations-list"),
      runDetails: required(root, "#aw-run-details"),
      workbench: required(root, ".aw-workbench"),
      reviewSection: required(root, "#aw-anchor-review"),
      reviewColumnB: required(root, "#awv7-col-b"),
      reviewSwitch: required(root, "#awv7-switch"),
      reviewTitleA: required(root, "#awv7-a-title"),
      reviewTextA: required(root, "#awv7-a-text"),
      reviewIncomplete: required(root, "#awv7-b-incomplete"),
      reviewSlide: required(root, "#awv7-b-slide"),
      reviewLog: required(root, "#awv7-b-log"),
      reviewPendingB: required(root, "#awv7-b-pending"),
      reviewPendingC: required(root, "#awv7-c-pending"),
      reviewCorr: required(root, "#awv7-b-corr"),
      reviewAuditContent: required(root, "#awv7-c-content"),
      reviewTrackView: required(root, "#awv7-b-track"),
      reviewCleanView: required(root, "#awv7-b-clean"),
      reviewReferences: required(root, "#awv7-b-refs"),
      reviewCards: required(root, "#awv7-c-cards"),
      reviewCitations: required(root, "#awv7-c-cites"),
      reviewColumnBodies: Array.from(root.querySelectorAll("#aw-anchor-review .v7-col-body")),
      reviewPanelTools: required(root, ".aw-panel-a .aw-panel-tools"),
      pasteRow: required(root, ".aw-paste-row"),
      toast: required(root, "#aw-toast"),
      toastTimer: null,
    };
  }

  function renderMarkdown(container, sourceText, options) {
    replaceChildren(container);
    const text = String(sourceText || "");
    const matched = new Set();
    const lines = text.replace(/\r\n/g, "\n").split("\n");
    let index = 0;
    while (index < lines.length) {
      const line = lines[index];
      if (!line.trim()) {
        index += 1;
        continue;
      }
      if (isTableStart(lines, index)) {
        const tableLines = [];
        while (index < lines.length && lines[index].includes("|")) {
          tableLines.push(lines[index]);
          index += 1;
        }
        container.appendChild(renderTable(tableLines, options, matched));
        continue;
      }
      const heading = line.match(/^(#{1,4})\s+(.+)$/);
      if (heading) {
        const level = Math.min(4, heading[1].length + 1);
        const node = create(`h${level}`, { className: "aw-md-heading" });
        appendInline(node, heading[2], options, matched);
        container.appendChild(node);
        index += 1;
        continue;
      }
      if (/^\s*[-*]\s+/.test(line) || /^\s*\d+[.)]\s+/.test(line)) {
        const list = create(/^\s*\d+[.)]\s+/.test(line) ? "ol" : "ul", { className: "aw-md-list" });
        while (index < lines.length && (/^\s*[-*]\s+/.test(lines[index]) || /^\s*\d+[.)]\s+/.test(lines[index]))) {
          const item = create("li");
          appendInline(item, lines[index].replace(/^\s*(?:[-*]|\d+[.)])\s+/, ""), options, matched);
          list.appendChild(item);
          index += 1;
        }
        container.appendChild(list);
        continue;
      }
      if (/^\s*>/.test(line)) {
        const quote = create("blockquote", { className: "aw-md-quote" });
        appendInline(quote, line.replace(/^\s*>\s?/, ""), options, matched);
        container.appendChild(quote);
        index += 1;
        continue;
      }
      const paragraphLines = [];
      while (
        index < lines.length &&
        lines[index].trim() &&
        !/^(#{1,4})\s+/.test(lines[index]) &&
        !/^\s*[-*]\s+/.test(lines[index]) &&
        !/^\s*\d+[.)]\s+/.test(lines[index]) &&
        !/^\s*>/.test(lines[index]) &&
        !isTableStart(lines, index)
      ) {
        paragraphLines.push(lines[index]);
        index += 1;
      }
      const paragraph = create("p", { className: "aw-md-p" });
      appendInline(paragraph, paragraphLines.join(" "), options, matched);
      container.appendChild(paragraph);
    }
    if (!container.childNodes.length) {
      container.appendChild(create("p", { className: "aw-empty-inline", text: t("noTextReturned") }));
    }
    return matched;
  }

  function appendInline(parent, text, options, matched) {
    const markers = Array.isArray(options && options.markers) ? options.markers : [];
    const citations = Array.isArray(options && options.citations) ? options.citations : [];
    const citationMatches = citationLabels(citations);
    let cursor = 0;
    const source = String(text || "");
    while (cursor < source.length) {
      const next = nextInlineMatch(source, cursor, markers, citationMatches);
      if (!next) {
        appendBoldText(parent, source.slice(cursor));
        break;
      }
      if (next.index > cursor) appendBoldText(parent, source.slice(cursor, next.index));
      if (next.type === "marker") {
        // Section 3.7 and section 7: a marked span must not rely on colour alone, so it
        // carries a glyph and a spoken label as well as its status class.
        const affix = markerAffix(next.marker.status);
        const button = create("button", {
          className: `aw-claim-marker aw-status-${safeClass(next.marker.status)}`,
          type: "button",
          title: `${claimLabel(next.marker.id)} | ${affix.label} | ${next.marker.category || "other"} | ${next.marker.reason || ""}`,
          dataClaimId: next.marker.id,
        });
        button.setAttribute("aria-label", `${affix.label}: ${next.text}`);
        button.append(
          create("span", { className: "aw-marker-glyph", text: affix.glyph, ariaHidden: "true" }),
          create("span", { className: "aw-marker-text", text: next.text }),
          create("span", { className: "aw-marker-tag", text: affix.label }),
        );
        button.addEventListener("click", () => options.onClaim(next.marker.id));
        parent.appendChild(button);
        matched.add(next.marker.id);
      } else {
        const button = create("button", {
          className: "aw-citation-marker",
          type: "button",
          text: next.ordinal ? `[${next.ordinal}]` : next.text,
          dataCitationId: next.citationId,
          title: `${next.citationId} - ${t("openInCitations")}`,
        });
        button.setAttribute("aria-label", `${t("openInCitations")}: ${next.citationId}`);
        button.addEventListener("click", () => options.onCitation(next.citationId));
        parent.appendChild(button);
      }
      cursor = next.index + next.text.length;
    }
  }

  function citationLabels(citations) {
    const labels = [];
    citations.forEach((citation, index) => {
      const citationId = String(citation.id || "");
      if (!citationId) return;
      const candidates = new Set([`[${citationId}]`]);
      const trailingNumber = citationId.match(/(\d+)$/);
      if (trailingNumber) candidates.add(`[${trailingNumber[1]}]`);
      candidates.add(`[${index + 1}]`);
      // The ordinal is what the reader sees. The backend writes [citation-1] inline,
      // which is long and noisy; the marker keeps pointing at the same real citation.
      candidates.forEach((label) => labels.push({ label, citationId, ordinal: index + 1 }));
    });
    return labels.sort((a, b) => b.label.length - a.label.length);
  }

  function nextInlineMatch(source, cursor, markers, citationMatches) {
    let best = null;
    markers.forEach((marker) => {
      const needle = String(marker.needle || "");
      if (needle.length < 8) return;
      const index = source.indexOf(needle, cursor);
      if (index === -1) return;
      if (!best || index < best.index || (index === best.index && needle.length > best.text.length)) {
        best = { type: "marker", index, text: needle, marker };
      }
    });
    citationMatches.forEach((candidate) => {
      const index = source.indexOf(candidate.label, cursor);
      if (index === -1) return;
      if (!best || index < best.index || (index === best.index && candidate.label.length > best.text.length)) {
        best = { type: "citation", index, text: candidate.label, citationId: candidate.citationId, ordinal: candidate.ordinal };
      }
    });
    return best;
  }

  // Emphasis that lost its other half. The corrected panel renders the Raw
  // Answer a sentence at a time, and a "**bold**" run whose closing marker sits
  // after a full stop is split across two segments -- so one segment carries an
  // opening "**" with nothing to close it. The pair-matching split below leaves
  // those in the plain text, and they reached the screen as literal asterisks.
  // There is no way to render half a bold run, so the marker comes off.
  const ORPHAN_EMPHASIS_RE = /\*{2,}|__/g;

  function appendBoldText(parent, text) {
    const parts = String(text || "").split(/(\*\*[^*]+\*\*|__[^_]+__)/g);
    parts.forEach((part) => {
      if (!part) return;
      const bold = part.match(/^(?:\*\*([^*]+)\*\*|__([^_]+)__)$/);
      if (bold) {
        parent.appendChild(create("strong", { text: bold[1] || bold[2] }));
        return;
      }
      const plain = part.replace(ORPHAN_EMPHASIS_RE, "");
      if (plain) appendText(parent, plain);
    });
  }

  function renderTable(lines, options, matched) {
    const wrap = create("div", { className: "aw-table-wrap" });
    const table = create("table", { className: "aw-md-table" });
    lines.forEach((line, index) => {
      if (/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line)) return;
      const row = create("tr");
      line.replace(/^\||\|$/g, "").split("|").forEach((cell) => {
        const node = create(index === 0 ? "th" : "td");
        appendInline(node, cell.trim(), options, matched);
        row.appendChild(node);
      });
      table.appendChild(row);
    });
    wrap.appendChild(table);
    return wrap;
  }

  function isTableStart(lines, index) {
    return Boolean(lines[index] && lines[index].includes("|") && lines[index + 1] && /^\s*\|?\s*:?-{3,}:?/.test(lines[index + 1]));
  }

  /* Panel A shows the UNCORRECTED answer. Only statuses Anchor actually judged
     against evidence belong here. "not_verifiable" means Anchor could not check
     the claim at all, and "partially_supported" means it IS supported with
     caveats - neither is a finding about the raw answer, and marking them made
     Anchor look like it had condemned claims it never evaluated. */



  function correctedMarkers(vm) {
    return vm.corrections
      .filter((correction) => correction.material)
      .map((correction) => ({
        id: correction.claimId,
        needle: correction.correctedClaim || correction.originalClaim,
        status: correction.verificationStatus,
        category: correction.category,
        reason: correction.reason,
      }));
  }

  function normalizeRawDuringStream(raw) {
    return {
      text: raw && raw.text ? raw.text : t("noRawAnswer"),
      provider: raw && raw.provider ? raw.provider : "-",
      model: raw && raw.model ? raw.model : "-",
      verificationStatus: raw && raw.verification_status ? raw.verification_status : "uncorrected",
    };
  }

  function metric(label, value) {
    const item = create("div", { className: "aw-metric" });
    item.append(create("span", { text: label }), create("strong", { text: value === null || value === undefined ? "-" : String(value) }));
    return item;
  }

  function smallStat(label, value) {
    const item = create("span", { className: "aw-small-stat" });
    item.append(create("span", { text: label }), create("strong", { text: String(value) }));
    return item;
  }

  /* Section 3.5. Internally a claim keeps the backend's id ("claim_6"); the reader sees
     "Claim 6". Sorting is numeric so claim_10 does not land before claim_2. */
  function claimLabel(claimId) {
    const raw = String(claimId || "").trim();
    if (!raw || raw === "-") return "-";
    const match = raw.match(/^claim[_\s-]*(\d+)$/i);
    return match ? `Claim ${Number(match[1])}` : raw;
  }

  function claimOrdinal(claimId) {
    const match = String(claimId || "").match(/(\d+)/);
    return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
  }

  function byClaimOrder(a, b) {
    const diff = claimOrdinal(a) - claimOrdinal(b);
    return diff !== 0 ? diff : String(a).localeCompare(String(b));
  }

  /* Glyph plus words for each verdict, so a marked span reads the same to someone who
     cannot separate the red from the green. */
  const MARKER_AFFIX = {
    supported: { glyph: "\u2713", key: "markerRetained" },
    partially_supported: { glyph: "\u2248", key: "markerQualified" },
    unsupported: { glyph: "\u2715", key: "markerRemoved" },
    conflicting: { glyph: "\u26A0", key: "markerConflicting" },
    not_verifiable: { glyph: "?", key: "markerNotVerifiable" },
  };

  function markerAffix(status) {
    const entry = MARKER_AFFIX[String(status || "").toLowerCase()] || { glyph: "\u2022", key: "markerOther" };
    return { glyph: entry.glyph, label: t(entry.key) };
  }

  function correctionRow(label, value, className) {
    const row = create("div", { className: `aw-correction-row${className ? " " + className : ""}` });
    row.append(create("span", { text: label }), create("p", { text: value }));
    return row;
  }

  function citationRow(label, value) {
    const row = create("div", { className: "aw-citation-row" });
    row.append(create("span", { text: label }), create("p", { text: value || "-" }));
    return row;
  }

  function keyValueGrid(rows) {
    const grid = create("dl", { className: "aw-run-grid" });
    rows.forEach(([key, value]) => {
      grid.append(create("dt", { text: key }), create("dd", { text: value === null || value === undefined || value === "" ? "-" : String(value) }));
    });
    return grid;
  }

  function stageEventList(events) {
    const details = create("details", { className: "aw-run-notes" });
    details.appendChild(create("summary", { text: t("observedStageEvents") }));
    if (!Array.isArray(events) || !events.length) {
      details.appendChild(create("p", { className: "aw-empty-inline", text: t("noStageEvents") }));
      return details;
    }
    const list = create("ol");
    events.forEach((event) => {
      list.appendChild(create("li", { text: `${event.stage} | ${event.observedAt}` }));
    });
    details.appendChild(list);
    return details;
  }

  function notesBlock(title, notes) {
    const details = create("details", { className: "aw-run-notes" });
    details.appendChild(create("summary", { text: title }));
    if (!Array.isArray(notes) || !notes.length) {
      details.appendChild(create("p", { className: "aw-empty-inline", text: t("noneReturned") }));
      return details;
    }
    const list = create("ul");
    notes.forEach((note) => list.appendChild(create("li", { text: note })));
    details.appendChild(list);
    return details;
  }

  function emptyBlock(message) {
    const block = create("div", { className: "aw-empty-block" });
    block.appendChild(create("p", { text: message }));
    return block;
  }

  // The adapter already restricts citation URLs to http/https, so nothing reaches
  // here unchecked today. But this is the sink, it is called "safe", and the only
  // thing making that true lives a layer away -- a future caller reading the name
  // would be entitled to pass it anything. A "javascript:" href set on an <a>
  // runs on click; target and rel do not stop it.
  function safeLink(href, text) {
    const link = create("a", { text });
    let url = null;
    try {
      const parsed = new URL(String(href || ""), window.location.href);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") url = parsed.href;
    } catch (_error) {
      url = null;
    }
    if (url) {
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    } else {
      link.setAttribute("aria-disabled", "true");
    }
    return link;
  }

  function populateSelect(select, values, selected) {
    replaceChildren(select);
    values.forEach((value) => {
      const option = create("option", { text: optionLabel(value) });
      option.value = value;
      option.selected = value === selected;
      select.appendChild(option);
    });
  }

  function phaseIcon(status) {
    if (status === "completed") return "OK";
    if (status === "running") return "...";
    if (status === "failed") return "!";
    if (status === "skipped") return "--";
    return "P";
  }

  function connectionLabel(status) {
    if (status === "connected") return t("connectionConnected");
    if (status === "degraded") return t("connectionDegraded");
    if (status === "disconnected") return t("connectionDisconnected");
    return t("connectionChecking");
  }

  function phaseLabel(phase) {
    const key = phase && phase.key;
    if (key === "raw_generation") return t("stageRaw");
    if (key === "retrieval") return t("stageRetrieval");
    if (key === "claim_retrieval") return t("stageClaimRetrieval");
    if (key === "claim_extraction") return t("stageExtraction");
    if (key === "verification") return t("stageVerification");
    if (key === "correction") return t("stageCorrection");
    return phase && phase.label ? phase.label : "-";
  }

  function statusLabel(status) {
    if (status === "pending") return t("statusPending");
    if (status === "running") return t("statusRunning");
    if (status === "completed") return t("statusCompleted");
    if (status === "failed") return t("statusFailed");
    if (status === "skipped") return t("statusSkipped");
    return status || "-";
  }

  function optionLabel(value) {
    return enumLabel("option", value);
  }

  function categoryLabel(value) {
    return enumLabel("option", value);
  }

  function verificationStatusLabel(value) {
    return enumLabel("verification", value);
  }

  function evidenceStatusLabel(value) {
    return enumLabel("evidence", value);
  }

  function frameworkStatusLabel(value) {
    return enumLabel("framework_status", value);
  }

  function severityLabel(value) {
    return enumLabel("severity", value);
  }

  function dependencyLabel(value) {
    return enumLabel("dependency", value);
  }

  function dependencyStatusLabel(value) {
    return enumLabel("dependency_status", value);
  }

  function citationIssueLabel(value) {
    if (value === "Citation metadata is incomplete in the API response.") {
      return t("citationIncompleteIssue");
    }
    return value || "-";
  }

  function booleanLabel(value) {
    if (value === true) return t("boolTrue");
    if (value === false) return t("boolFalse");
    return value === null || value === undefined ? "-" : String(value);
  }

  function enumLabel(prefix, value) {
    if (value === null || value === undefined || value === "") return "-";
    const raw = String(value);
    const key = `${prefix}.${raw.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")}`;
    const translated = t(key);
    return translated === key ? raw : translated;
  }

  // workspace-api.js 里的错误文案只有英文（它不认识界面语言）。需要双语的那几条
  // 在这里按错误码翻一次；没有对应译文的照原样显示——把一条说清了原因的英文错误
  // 换成一句通用的中文提示，是把信息丢掉，不是本地化。
  // 和 UI_TEXT 一样放在模块作用域：const 不提升，放进 initWorkspace 就得赌没有哪
  // 一步在声明之前读到它。
  const LOCALIZED_ERROR_KEYS = { STREAM_UNAVAILABLE: "errorStreamUnavailable" };

  function localizedErrorMessage(info) {
    const key = info && LOCALIZED_ERROR_KEYS[info.code];
    if (key) return t(key);
    return (info && info.message) || "";
  }

  function t(key, params) {
    const source = UI_TEXT[currentUiLanguage] || UI_TEXT.en;
    const fallback = UI_TEXT.en;
    const raw = source[key] || fallback[key] || key;
    return String(raw).replace(/\{([^}]+)\}/g, (_match, name) => {
      const value = params && Object.prototype.hasOwnProperty.call(params, name) ? params[name] : "";
      return value === null || value === undefined ? "" : String(value);
    });
  }

  function safeClass(value) {
    return String(value || "unknown").toLowerCase().replace(/[^a-z0-9_-]+/g, "-");
  }

  function cssEscape(value) {
    if (window.CSS && window.CSS.escape) return window.CSS.escape(String(value || ""));
    return String(value || "").replace(/["\\]/g, "\\$&");
  }

  function isDebugMode() {
    return new URLSearchParams(window.location.search).get("debug") === "1" ||
      window.location.hostname === "127.0.0.1" ||
      window.location.hostname === "localhost";
  }

  function reducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function safeLocalStorageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_error) {
      return null;
    }
  }

  function safeLocalStorageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (_error) {
      return;
    }
  }

  function required(root, selector) {
    const element = root.querySelector(selector);
    if (!element) throw new Error(`Missing required workspace element: ${selector}`);
    return element;
  }

  function create(tagName, options) {
    const element = document.createElement(tagName);
    const opts = options || {};
    if (opts.className) element.className = opts.className;
    if (opts.text !== undefined) element.textContent = String(opts.text);
    if (opts.type) element.type = opts.type;
    if (opts.title) element.title = opts.title;
    if (opts.ariaHidden) element.setAttribute("aria-hidden", opts.ariaHidden);
    if (opts.dataClaimId) element.dataset.claimId = opts.dataClaimId;
    if (opts.dataCorrectionId) element.dataset.correctionId = opts.dataCorrectionId;
    if (opts.dataCitationId) element.dataset.citationId = opts.dataCitationId;
    if (typeof opts.onClick === "function") element.addEventListener("click", opts.onClick);
    return element;
  }

  function appendText(parent, text) {
    parent.appendChild(document.createTextNode(String(text || "")));
  }

  function replaceChildren(element) {
    while (element.firstChild) element.removeChild(element.firstChild);
  }

  window.AnchorWorkspaceUi = {
    renderMarkdown,
  };
})();
