/* Platform organization accounts and partnerships. */
document.addEventListener('DOMContentLoaded', () => {
  const api = window.BridgewayApi;
  const partnerApi = window.BridgewayPartnerCounts;
  let organizations = [], partnerships = [], partnershipError = '', partnershipLoading = true, partnershipRequest = 0;
  const organizationDirectories = {
    company: { panel: 'platform-companies', path: '/api/companies', records: [], loading: true, version: 0 },
    college: { panel: 'platform-colleges', path: '/api/colleges', records: [], loading: true, version: 0 }
  };
  const $ = id => document.getElementById(id);
  let partnershipView = 'list', selectedNetworkOrg = null, selectedNetworkLink = null;
  let focusedNetworkCollege = 'all';
  const mapMobile = window.matchMedia('(max-width: 760px)');
  const mapMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const linkStatus = link => link.status === 'Active' ? 'Active' : 'Paused';
  const titles = {
    'platform-overview':['Platform overview','Manage the colleges and companies that make Bridgeway possible.'],
    'platform-companies':['Company accounts','Create accounts, maintain contact details, and manage company access.'],
    'platform-colleges':['College accounts','Manage college details and their administrator accounts.'],
    'platform-partnerships':['Partnerships','Connect colleges and companies for internship opportunities.'],
    'platform-issues':['Support','Follow conversations and resolve requests across the platform.']
  };
  const orgName = id => organizations.find(org => org.id === id)?.name || 'Organization';
  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function action(text, callback, label) {
    const node = element('button',text,'bw-tag-btn'); node.type='button';
    if (label) node.setAttribute('aria-label',label);
    node.addEventListener('click',callback); return node;
  }
  function badge(status) {
    return element('span',status,`platform-status${status==='Paused'?' is-paused':['Suspended','Inactive','Resolved'].includes(status)?' is-muted': ['Open','In progress'].includes(status)?' is-pending':''}`);
  }
  function cell(row, content) { const td=element('td'); td.append(content); row.append(td); return td; }
  function identity(name,meta) { const div=element('div'); div.append(element('span',name,'platform-record-name'),element('span',meta,'platform-record-meta')); return div; }
  function filterTable(panelId) {
    const query=document.querySelector(`[data-platform-search="${panelId}"]`).value.trim().toLowerCase();
    const rows=Array.from($(`${panelId}-rows`).rows); let count=0;
    rows.forEach(row => {row.hidden=!row.textContent.toLowerCase().includes(query); if(!row.hidden) count++;});
    document.querySelector(`[data-result-count="${panelId}"]`).textContent=`${count} of ${rows.length} records`;
    document.querySelector(`[data-empty="${panelId}"]`).hidden=count>0;
    const directory = Object.values(organizationDirectories).find(item => item.panel === panelId);
    if (directory) {
      const empty = document.querySelector(`[data-empty="${panelId}"]`);
      empty.textContent = directory.error || (directory.loading ? 'Loading accounts…' : rows.length ? 'No matching records.' : 'No accounts yet.');
      if (directory.loading || directory.error) document.querySelector(`[data-result-count="${panelId}"]`).textContent = '';
    }
    if (panelId === 'platform-partnerships') {
      const empty = document.querySelector('[data-empty="platform-partnerships"]');
      empty.hidden = count > 0 && !partnershipError;
      empty.textContent = partnershipError || (partnershipLoading ? 'Loading partnerships…' : rows.length ? 'No matching partnerships.' : 'No partnerships found.');
      if (partnershipError) empty.append(' ', action('Retry', loadPartnerships));
      renderPartnershipMap();
    }
  }
  async function loadPartnerships() {
    const request = ++partnershipRequest;
    try {
      partnershipLoading = true;
      partnershipError = '';
      const records = await partnerApi.list();
      if (request !== partnershipRequest) return;
      partnerships = records.map(row => ({
        ...row, id: row.partnershipId, college: row.collegeId, company: row.companyId
      }));
    } catch (error) {
      if (request === partnershipRequest) partnershipError = error.message;
    } finally {
      if (request === partnershipRequest) {
        partnershipLoading = false;
        render();
      }
    }
  }
  async function togglePartnership(link, button) {
    if (button.disabled) return;
    button.disabled = true;
    try {
      if (await partnerApi.toggle(link)) await loadPartnerships();
    } catch (error) {
      if (error.code === 'conflict') await loadPartnerships();
      showPortalToast(error.message);
    } finally {
      button.disabled = false;
    }
  }
  function partnershipAction(link, short = false) {
    const label = link.status === 'Active' ? 'Pause' : 'Resume';
    const button = action(short ? label : label + ' partnership', () => togglePartnership(link, button),
      label + ' partnership between ' + link.collegeName + ' and ' + link.companyName);
    button.dataset.confirmation = 'custom';
    return button;
  }
  function networkSelection(orgId,linkId=null) {
    if(organizations.find(org=>org.id===orgId)?.type==='college') focusedNetworkCollege=orgId;
    selectedNetworkOrg=orgId; selectedNetworkLink=linkId;
    renderPartnershipMap();
    const company=partnerships.find(link=>link.id===linkId)?.company;
    const control=linkId?document.querySelector(`[data-network-link="${linkId}"]`)||document.querySelector(`[data-network-org="${company}"]`):document.querySelector(`[data-network-org="${orgId}"]`);
    control?.focus({preventScroll:true});
  }
  function renderNetworkDetail() {
    const detail=$('partnershipMapDetail'); detail.replaceChildren();
    const link=partnerships.find(item=>item.id===selectedNetworkLink);
    const org=organizations.find(item=>item.id===selectedNetworkOrg);
    if(link) {
      detail.append(element('span','PARTNERSHIP DETAILS','partnership-map-eyebrow'),element('h3',orgName(link.college)),element('p',`Connected to ${orgName(link.company)}`,'network-detail-company'),badge(linkStatus(link)));
      const controls=element('div',undefined,'network-detail-actions');
      controls.append(partnershipAction(link));
      detail.append(controls);
    } else if(org) {
      detail.append(element('span',org.type==='college'?'COLLEGE CONNECTIONS':'COMPANY CONNECTIONS','partnership-map-eyebrow'),element('h3',org.name),element('p',`${org.location} · ${org.status} account`,'network-detail-company'));
      const links=partnerships.filter(l=>l.college===org.id||l.company===org.id);
      detail.append(element('p',`${links.length} partner connection${links.length===1?'':'s'}. Select one to inspect its status and actions.`,'network-detail-note'));
      links.forEach(l=>{const button=action(orgName(org.type==='college'?l.company:l.college),()=>networkSelection(null,l.id));button.append(badge(linkStatus(l)));button.classList.add('network-detail-partner');detail.append(button);});
    } else {
      const icon=element('i',undefined,'bi bi-diagram-3');icon.setAttribute('aria-hidden','true');
      const well=element('span',undefined,'network-detail-icon');well.append(icon);
      detail.append(well,element('h3','Explore a partnership.'),element('p',focusedNetworkCollege==='all'?'Select a college to rearrange the map around its partners. Select a company or connection to inspect partnership details.':'Select a partner company to view details or pause and resume its connection to this college.','network-detail-note'));
    }
  }
  function renderPartnershipMap() {
    if(partnershipView!=='map') return;
    const previous=mapMotion.matches?[]:Array.from(document.querySelectorAll('[data-network-org]')).map(node=>({id:node.dataset.networkOrg,rect:node.getBoundingClientRect()}));
    const query=document.querySelector('[data-platform-search="platform-partnerships"]').value.trim().toLowerCase();
    const matching=partnerships.filter(l=>`${orgName(l.college)} ${orgName(l.company)} ${linkStatus(l)}`.toLowerCase().includes(query));
    if(focusedNetworkCollege!=='all'&&!matching.some(l=>l.college===focusedNetworkCollege)) focusedNetworkCollege='all';
    const picker=$('networkCollege');picker.replaceChildren();
    const all=element('option','All colleges');all.value='all';picker.append(all);
    organizations.filter(o=>o.type==='college'&&matching.some(l=>l.college===o.id)).forEach(o=>{const option=element('option',o.name);option.value=o.id;picker.append(option);});
    picker.value=focusedNetworkCollege;
    const overview=focusedNetworkCollege==='all';
    $('networkMapTitle').textContent=overview?'See the connections.':'Your college connections.';
    document.querySelector('.partnership-map-columns span').textContent=overview?'Colleges':'Selected college';
    document.querySelector('.network-map-hint').textContent=overview?'Select a college to simplify the map. Select a connection for partnership details.':'Select a company to view its partnership details.';
    const links=overview?matching:matching.filter(l=>l.college===focusedNetworkCollege);
    const ids=new Set(links.flatMap(l=>[l.college,l.company]));
    if(overview&&!query) organizations.forEach(o=>ids.add(o.id));
    if(selectedNetworkLink&&!links.some(l=>l.id===selectedNetworkLink)) selectedNetworkLink=null;
    if(selectedNetworkOrg&&!ids.has(selectedNetworkOrg)) selectedNetworkOrg=null;
    const nodes=$('partnershipMapNodes'),svg=$('partnershipMapLines'),canvas=$('partnershipMapCanvas');
    nodes.replaceChildren();svg.replaceChildren();
    canvas.classList.toggle('is-overview',overview);
    const positions=new Map(),halfWidth=overview?126:153;
    canvas.style.height=`${Math.max(510,...['college','company'].map(type=>organizations.filter(o=>o.type===type&&ids.has(o.id)).length*180))}px`;
    for(const type of ['college','company']) {
      const members=organizations.filter(o=>o.type===type&&ids.has(o.id));
      if(overview&&type==='company') {
        const colleges=organizations.filter(o=>o.type==='college'&&ids.has(o.id));
        const rank=company=>Math.max(-1,...links.filter(l=>l.company===company.id).map(l=>colleges.findIndex(c=>c.id===l.college)));
        members.sort((a,b)=>rank(a)-rank(b));
      }
      members.forEach((org,i)=>{
        const x=type==='college'?(overview?170:190):(overview?730:710),y=35+(i+.5)*430/members.length;
        positions.set(org.id,{x,y});
        const connection=!overview&&type==='company'?links.find(l=>l.company===org.id):null;
        const node=action('',()=>networkSelection(connection?null:org.id,connection?.id),connection?`View partnership with ${org.name}`:type==='college'?`Focus map on ${org.name}`:`View ${org.name} connections`);
        node.className=`network-node network-node--${type}`;node.dataset.networkOrg=org.id;
        if(connection) node.dataset.networkLink=connection.id;
        node.style.left=`${x/9}%`;node.style.top=`${y/5}%`;
        const selected=selectedNetworkOrg===org.id||Boolean(connection&&selectedNetworkLink===connection.id);
        node.classList.toggle('is-selected',selected);node.setAttribute('aria-pressed',String(selected));
        const mark=element('span',undefined,'network-node-mark'),icon=element('i',undefined,type==='college'?'bi bi-mortarboard':'bi bi-buildings');
        icon.setAttribute('aria-hidden','true');mark.append(icon);
        const count=partnerships.filter(l=>l.college===org.id||l.company===org.id).length;
        node.append(mark,element('strong',org.name),element('small',`${org.location} · ${count} partner${count===1?'':'s'}`));nodes.append(node);
        if(connection) node.append(badge(linkStatus(connection)));
      });
    }
    links.forEach(link=>{
      const a=positions.get(link.college),b=positions.get(link.company),status=linkStatus(link);
      if (!a || !b) return;
      const path=document.createElementNS('http://www.w3.org/2000/svg','path');
      path.setAttribute('d',`M ${a.x+halfWidth} ${a.y} C 410 ${a.y}, 490 ${b.y}, ${b.x-halfWidth} ${b.y}`);
      path.setAttribute('class',`network-link${status==='Paused'?' is-paused':status==='Account suspended'?' is-blocked':''}${selectedNetworkLink===link.id?' is-selected':''}`);
      path.classList.toggle('is-dimmed',Boolean(selectedNetworkLink&&selectedNetworkLink!==link.id||selectedNetworkOrg&&link.college!==selectedNetworkOrg&&link.company!==selectedNetworkOrg));
      svg.append(path);path.addEventListener('click',()=>networkSelection(null,link.id));
    });
    renderNetworkDetail();
    previous.forEach(old=>{
      const node=document.querySelector(`[data-network-org="${old.id}"]`);if(!node)return;
      const rect=node.getBoundingClientRect(),dx=old.rect.x-rect.x,dy=old.rect.y-rect.y;
      if(Math.abs(dx)+Math.abs(dy)>1) node.animate([{transform:`translate(-50%,-50%) translate(${dx}px,${dy}px)`},{transform:'translate(-50%,-50%)'}],{duration:420,easing:'cubic-bezier(.22,1,.36,1)'});
    });
  }
  function setPartnershipView(view) {
    if(view==='map'&&mapMobile.matches)return;
    const fromMap=partnershipView==='map';
    const source=Array.from(document.querySelectorAll(fromMap?'[data-network-org]':'#platform-partnerships-rows tr:not([hidden]) td:nth-child(-n+2)')).map(node=>({name:node.dataset.networkOrg?orgName(node.dataset.networkOrg):node.textContent,rect:node.getBoundingClientRect()}));
    partnershipView=view;
    $('partnershipList').hidden=view==='map';$('partnershipMap').hidden=view!=='map';
    document.querySelectorAll('[data-partnership-view]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.partnershipView===view)));
    renderPartnershipMap();
    if(!mapMotion.matches) {
      const targets=document.querySelectorAll(view==='map'?'[data-network-org]':'#platform-partnerships-rows tr:not([hidden]) td:nth-child(-n+2)');
      targets.forEach(node=>{
        const name=node.dataset.networkOrg?orgName(node.dataset.networkOrg):node.textContent, previous=source.find(s=>s.name===name);
        if(!previous)return;const rect=node.getBoundingClientRect(),base=node.classList.contains('network-node')?'translate(-50%, -50%)':'translate(0,0)';
        node.animate([{transform:`${base} translate(${previous.rect.x-rect.x}px,${previous.rect.y-rect.y}px) scale(.9)`,opacity:.25},{transform:base,opacity:1}],{duration:500,easing:'cubic-bezier(.22,1,.36,1)'});
      });
    }
  }
  document.querySelectorAll('[data-partnership-view]').forEach(button=>button.addEventListener('click',()=>setPartnershipView(button.dataset.partnershipView)));
  $('partnershipMapReset').addEventListener('click',()=>{focusedNetworkCollege='all';selectedNetworkOrg=null;selectedNetworkLink=null;renderPartnershipMap();});
  $('networkCollege').addEventListener('change',event=>{focusedNetworkCollege=event.target.value;selectedNetworkOrg=null;selectedNetworkLink=null;renderPartnershipMap();});
  function renderOrganizations(type) {
    const { panel, records } = organizationDirectories[type];
    const body = $(`${panel}-rows`);
    body.replaceChildren(...records.map(org => {
      const row = element('tr');
      cell(row, identity(org.name, type === 'company' ? 'Company account' : 'College account'));
      const contact = identity(org.admin?.fullName || 'No administrator assigned', org.admin?.email);
      if (org.admin?.status === 'Suspended') contact.append(badge(org.admin.status));
      cell(row, contact);
      cell(row, element('span', org.city || ''));
      cell(row, badge(org.status));
      const controls = element('div', undefined, 'd-inline-flex gap-2');
      const manage = action('Manage', () => openOrganization(type, org), `Manage ${org.name}`);
      const label = org.status === 'Active' ? 'Deactivate' : 'Activate';
      const toggle = action(label, () => toggleOrganization(type, org, manage, toggle), `${label} ${org.name}`);
      toggle.dataset.confirmation = 'custom';
      toggle.setAttribute('aria-haspopup', 'dialog');
      controls.append(manage, toggle);
      cell(row, controls);
      return row;
    }));
    filterTable(panel);
  }
  async function refreshOrganizations(type, id) {
    const directory = organizationDirectories[type];
    const version = ++directory.version;
    try {
      if (api?.user()?.role !== 'PlatformAdmin') throw new Error('Sign in as Platform Admin to load organization accounts.');
      const records = await api.get(directory.path);
      if (version === directory.version) {
        Object.assign(directory, { records, error: '', loading: false });
        renderOrganizations(type);
        render();
        document.dispatchEvent(new Event('bridgeway:dashboard-refresh'));
      }
      return records.find(org => org.id === id);
    } catch (error) {
      if (version === directory.version) {
        Object.assign(directory, { records: [], error: error.message + ' Reload the page to try again.', loading: false });
        renderOrganizations(type);
      }
    }
  }
  async function toggleOrganization(type, org, manage, toggle) {
    const status = org.status === 'Active' ? 'Inactive' : 'Active';
    const label = toggle.textContent;
    const approved = await window.BridgewayUX.confirmAction({
      title: `${label} this organization?`,
      message: org.name + (status === 'Inactive' ? ' will be marked inactive. Its account history will be kept.' : ' will be marked active.'),
      action: label
    });
    if (!approved || !toggle.isConnected) return;
    manage.disabled = toggle.disabled = true;
    try {
      await api.put('/api/organizations/' + encodeURIComponent(org.id) + '/status', { status });
      await refreshOrganizations(type);
      showPortalToast(status === 'Active' ? 'Organization activated.' : 'Organization deactivated.');
    } catch (error) {
      if (error.code === 'conflict') await refreshOrganizations(type);
      showPortalToast(error.message, 'bi-exclamation-circle text-danger');
    } finally {
      manage.disabled = toggle.disabled = false;
    }
  }
  function render() {
    organizations = Object.entries(organizationDirectories).flatMap(([type, directory]) =>
      directory.records.map(org => ({ ...org, type, location: org.city || '' })));
    for (const link of partnerships) {
      for (const [id, name, type] of [[link.college, link.collegeName, 'college'], [link.company, link.companyName, 'company']]) {
        if (!organizations.some(org => org.id === id)) organizations.push({ id, name, type, location: '' });
      }
    }
    $('platform-partnerships-rows').replaceChildren(...partnerships.map(link => {
      const row = element('tr');
      cell(row, element('span', link.collegeName));
      cell(row, element('span', link.companyName));
      cell(row, badge(linkStatus(link)));
      cell(row, partnershipAction(link, true));
      Array.from(row.cells).forEach((td, index) => td.dataset.label = ['College', 'Company', 'Status', 'Actions'][index]);
      return row;
    }));
    filterTable('platform-partnerships');
  }
  function openOrganization(type,org=null) {
    if(!window.BridgewayAccountEditor){showPortalToast('Account editor could not load. Reload and try again.');return;}
    window.BridgewayAccountEditor.open(type,org,()=>window.switchTab(organizationDirectories[type].panel),id=>refreshOrganizations(type,id));
  }
  document.querySelectorAll('[data-create-org]').forEach(button=>button.addEventListener('click',()=>openOrganization(button.dataset.createOrg)));
  document.querySelectorAll('[data-close-dialog]').forEach(button=>button.addEventListener('click',()=>button.closest('dialog').close()));
  document.querySelectorAll('[data-platform-search]').forEach(input=>input.addEventListener('input',()=>filterTable(input.dataset.platformSearch)));
  document.querySelectorAll('[data-platform-tab]').forEach(button=>button.addEventListener('click',()=>window.switchTab(button.dataset.platformTab)));
  function updateTitle() {
    const panel=document.querySelector('.bw-tab-panel.is-active'); const title=titles[panel?.id]; if(!title)return;
    $('platformPageTitle').textContent=title[0]; $('platformPageDescription').textContent=title[1];
    $('platformOverviewTools').hidden=panel.id!=='platform-overview';
  }
  document.querySelectorAll('.bw-tab-panel').forEach(panel=>new MutationObserver(updateTitle).observe(panel,{attributes:true,attributeFilter:['class']}));
  render(); loadPartnerships(); updateTitle();
  for (const type of Object.keys(organizationDirectories)) {
    renderOrganizations(type);
    refreshOrganizations(type);
  }
});
