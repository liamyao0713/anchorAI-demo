/* Per-run structured evidence, projected by the same API that produced the answer. */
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
    root.hidden = !data?.profile && data?.status !== "failed" && !validation && !extraction;
    if (root.hidden) return;
    root.append(el("h2",tr("本次检索与出处","Evidence and sources for this run")));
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
      const text=[tr('规则判定','Rule assessment')+' · '+describe(m.status),parts.join(' / '),action,
        tr('原排名 → 选材顺位','Rank → selection position')+' '+(m.before_rank??'—')+' → '+(m.after_rank??'—'),
        m.partner&&tr('对应条目 ','Paired item ')+m.partner,
        m.packet_position?tr('全包位置 ','Packet position ')+m.packet_position:m.role==='not_sent'?tr('最终未入包','Outside final packet'):tr('包位置未记录','Packet position unavailable'),
        ({own:tr('本组自选','Selected here'),supplement:tr('原答补引','Supplement'),assigned:tr('归入本组','Assigned here'),outside_group:tr('仅其他组','Other group only')})[m.role],
        m.blocked, ...(m.reasons||[]).filter(x=>!/^\w+=\w+$/.test(x))];
      return text.filter(Boolean).join(' · ');
    };
    const showMatches=(group,g)=>{
      const m=g.pico_match;if(!m)return;
      if(!m.swap&&!m.strict){group.append(el('p',tr('本组关闭匹配调整','Matching adjustment off')));return;}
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
      const detail = details((trace?.rank != null ? "#" + trace.rank + " · " : row?.rank!=null ? "#"+row.rank+" · " : "") + title +
        (trace ? " · "+(trace.kind || tr("排序分","Ranking score"))+" "+number(trace.ranking_score) : ""));
      const origin=el("p",(found?.item?.item_id || id) + (row?.article_id ? " · "+row.article_id : ""));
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
      const m=group?.pico_match?.rows?.[localId(id)];
      if(m){const p=el('p',matchText(m));p.style.overflowWrap='anywhere';detail.insertBefore(p,detail.children[1]||null);}
      return detail;
    };
    for (const g of data.groups || []) {
      const pi = (data.picos || []).find(p=>p.id===g.id);
      const group=details(g.id+" · "+(pi?.question || tr("组内证据","Evidence in group")));showMatches(group,g);
      const gate = g.jev || {};
      group.append(el("p","Jev · "+tr("筛前","Before")+" "+number(gate.before)+" · "+tr("保留","Kept")+" "+number(gate.after)+
        " · "+tr("剔除","Removed")+" "+number(gate.removed)+" · "+tr("未判定","Unknown")+" "+number(gate.unknown)+
        (gate.degraded ? " · "+tr("筛选服务降级","Filter degraded") : "")));
      group.append(el("p","S = wR·R + wQ·Q + wA·A + wT·T − P · "+JSON.stringify(g.score_weights || {})+
        (profile === "rrf" ? " · RRF = Σ 1/(60 + rank)" : "")));
      group.append(el("p",tr("R 为题目相关度，Q 为文献质量分量，A 为适用性分量，T 为时间分量，P 为来源惩罚。各组分数用于本次检索排序。","R represents relevance, Q the quality component, A applicability, T recency and P the source penalty.")));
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
        for(const row of g.items||[]) all.append(explain(row.id,g,row));
      }); group.append(all); root.append(group);
      for(const [title,rows] of [[tr("排序前剔除或未评分","Excluded or unscored"),g.excluded],
                                [tr("A 引文补入","Added from A citations"),g.supplemental],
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
