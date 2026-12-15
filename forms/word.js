function zip(files){
 const out=[],dir=[],encode=s=>new TextEncoder().encode(s);
 const n=(v,size=4)=>Array.from({length:size},(_,i)=>(v>>>(8*i))&255),s=x=>n(x,2);
 for(let [key,val] of Object.entries(files)){
  let bytes=typeof val==="string"?encode(val):val,name=encode(key),crc=-1,start=out.length;
  for(let b of bytes){crc^=b;for(let j=0;j<8;j++)crc=crc&1?(crc>>>1)^0xedb88320:crc>>>1}
  const meta=[...s(20),...s(0),...s(0),...s(0),...s(33),...n(~crc),...n(bytes.length),...n(bytes.length),...s(name.length),...s(0)];
  out.push(...n(0x04034b50),...meta,...name);for(let b of bytes)out.push(b);
  dir.push(...n(0x02014b50),...s(20),...meta,...Array(10).fill(0),...n(start),...name)
 }
 let count=Object.keys(files).length;
 return new Uint8Array([...out,...dir,...n(0x06054b50),...n(0),...s(count),...s(count),...n(dir.length),...n(out.length),0,0])
}
function docx(paper,logo){
 const esc=x=>x.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const wide=paper.dataset.orientation==='landscape';
 const pageWidth=wide?16838:11906,pageHeight=wide?11906:16838;
 const area=pageWidth-1530;
 function para(text,center=false,bold=false,size=23){
 return '<w:p><w:pPr><w:bidi/><w:spacing w:after="80"/><w:jc w:val="'+(center?'center':'right')+'"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:cs="Arial"/>'+(bold?'<w:b/><w:bCs/>':'')+'<w:sz w:val="'+size+'"/><w:szCs w:val="'+size+'"/><w:rtl/></w:rPr><w:t xml:space="preserve">'+esc(text).split('\n').join('</w:t><w:br/><w:t xml:space="preserve">')+'</w:t></w:r></w:p>'}
 function table(t){
 let pending={},cols=1;
 let rows=Array.from(t.rows,(r,i)=>{
 let items=[],j=0;
 function continued(){while(pending[j]?.left){let p=pending[j];p.left--;items.push([p.width,'continue','']);j+=p.width}}
 for(const c of r.cells){
 continued();let w=c.colSpan;
 if(c.rowSpan>1)pending[j]={left:c.rowSpan-1,width:w};
 items.push([w,c.rowSpan>1?'restart':'',c.innerText]);j+=w}
 continued();cols=Math.max(cols,j);return items});
 const percentages=Array.from(t.querySelectorAll('col'),c=>parseFloat(c.style.width));
 const widths=Array.from({length:cols},(_,i)=>Math.floor(area*(percentages.length===cols?percentages[i]/100:1/cols)));
 const grid=widths.map(w=>'<w:gridCol w:w="'+w+'"/>').join('');
 const spanWidth=(start,span)=>widths.slice(start,start+span).reduce((a,b)=>a+b,0);
 let borders=['top','left','bottom','right','insideH','insideV'].map(x=>'<w:'+x+' w:val="single" w:sz="5" w:color="91AAA9"/>').join('');
 return '<w:tbl><w:tblPr><w:bidiVisual w:val="'+(t.dir==='ltr'?0:1)+'"/><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>'+borders+'</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>'+grid+'</w:tblGrid>'+rows.map((r,i)=>'<w:tr><w:trPr><w:cantSplit/></w:trPr>'+r.map(([span,m,text],k)=>'<w:tc><w:tcPr><w:tcW w:w="'+spanWidth(r.slice(0,k).reduce((a,c)=>a+c[0],0),span)+'" w:type="dxa"/><w:gridSpan w:val="'+span+'"/>'+(m?'<w:vMerge w:val="'+m+'"/>':'')+(!i?'<w:shd w:fill="DEF1ED"/>':'')+'</w:tcPr>'+para(text,true,!i,t.classList.contains('dense')?17:19)+'</w:tc>').join('')+'</w:tr>').join('')+'</w:tbl>'
 }
 const imageFiles=logo?{
 'word/media/ministry.png':logo,
 'word/_rels/document.xml.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/ministry.png"/></Relationships>'
 }:{};
 function mast(el){
 const drawing=`<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
 <wp:extent cx="1000000" cy="760000"/><wp:docPr id="1" name="وزارة التعليم"/>
 <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic>
 <pic:nvPicPr><pic:cNvPr id="1" name="ministry.png"/><pic:cNvPicPr/></pic:nvPicPr>
 <pic:blipFill><a:blip r:embed="rIdLogo"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
 <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="1000000" cy="760000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
 </pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
 const cell=(width,body)=>'<w:tc><w:tcPr><w:tcW w:w="'+width+'" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>'+body+'</w:tc>';
 return '<w:tbl><w:tblPr><w:tblW w:w="'+area+'"  w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="'+((area-2200)/2)+'" /><w:gridCol w:w="2200"/><w:gridCol w:w="'+((area-2200)/2)+'" /></w:tblGrid><w:tr>'+cell((area-2200)/2,para(el.querySelector('.form-date')?.innerText||'',false,false,20).replace('w:val="right"','w:val="left"'))+cell(2200,logo?drawing:'<w:p/>')+cell((area-2200)/2,para(el.querySelector('.identity')?.innerText??el.innerText,false,true))+'</w:tr></w:tbl>';
 }
 let body=[...paper.childNodes].map(el=>el.className==='mast'?mast(el):el.nodeName==='TABLE'?table(el):para(el.innerText??el.textContent,el.nodeName==='H2'||el.className==='meta',el.nodeName==='H2'||el.className==='mast',el.nodeName==='H2'?31:23)).join('');
 return zip({...imageFiles,'[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="png" ContentType="image/png"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
 '_rels/.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
 'word/document.xml':'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body+'<w:sectPr><w:pgSz w:w="'+pageWidth+'" w:h="'+pageHeight+'" w:orient="'+(wide?'landscape':'portrait')+'" /><w:pgMar w:top="765" w:right="765" w:bottom="765" w:left="765"/><w:bidi/></w:sectPr></w:body></w:document>'})
}
async function word(paper,title){
 let logo;
 if(paper.querySelector('.ministry-logo')){
  try{
   const response=await fetch('../icons/ministry-of-education.png');
   if(!response.ok)throw Error();
   logo=new Uint8Array(await response.arrayBuffer());
  }catch{return note('تعذر تضمين شعار الوزارة في ملف Word')}
 }
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([docx(paper,logo)],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));a.download=title+'.docx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
