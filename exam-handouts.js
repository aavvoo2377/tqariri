// Operational printouts are separate from the ministry's numbered forms.
// Each row describes the same cells in PDF and editable Word, in RTL order.
globalThis.ExamHandouts=(()=>{
  const titles={register:'كشف المناداة والتوقيع',summary:'تقرير لجان الاختبارات',labels:'ملصقات أرقام الجلوس',doors:'لوحات أبواب اللجان',pack:'جميع مطبوعات اللجان'};
  const teal='075D58',gold='B18D4F',light='E6F3F1',rule='92AEAC',white='FFFFFF';
  const cell=(text,size,fill=white,bold=false,line='',width=100)=>({text:String(text??''),size,fill,bold,line,width});
  const row=(height,...cells)=>({height,cells});
  const band=(height,fill)=>row(height,cell('',1,fill));
  const text=(height,value,size,bold=false,fill=white)=>row(height,cell(value,size,fill,bold));
  const line=(height,items,widths,size,head=false)=>row(height,...items.map((v,i)=>cell(v,size,head?light:white,head,rule,widths[i])));
  const sheet=(kind,rows,land=false)=>({kind,rows,n:kind,w:land?606.24:428.4,h:land?428.4:606.24,fields:[]});
  function weeklyRegister(days,students,start){
    const head=(t,w)=>cell(t,7,white,true,'444444',w);
    const columns=days.flatMap(day=>day.length===2?day.map(c=>[c,7]):[[day[0],14]]);
    const data=(t,w,sz=7)=>cell(t,sz,white,false,'444444',w);
    return [
      row(16,head('م',5),head('اسم الطالب',25),...days.map((d,i)=>head(ExamEngine.days[i],14))),
      row(14,data('',5),data('التاريخ',25),...days.map(d=>data(d[0]?.hijri||'',14,6.7))),
      row(18,head('',5),head('المادة',25),...columns.map(([c,w])=>data(c?.subject||'',w,7))),
      row(12,head('',5),head('توقيع الطالب',25),...columns.map(([c,w])=>data(c?'التوقيع':'',w,6))),
      ...Array.from({length:15},(_,i)=>{
        const s=students[i];
        return row(16,data(s?start+i+1:'',5),{...data(s?.name,25,7),student:true},...columns.map(([,w])=>data('',w)));
      }),
      row(20,head('',5),head('اسم الملاحظ',25),...columns.map(([c,w])=>data(c?.observers,w,7))),
      row(16,head('',5),head('التوقيع',25),...columns.map(([,w])=>data('',w)))
    ];
  }
  function reserveSheets(p,r,date){
    const result=[],max=19,widths=[9,42,24,25];
    const grid=(h,items,widths,fill=white,size=8,bold=false)=>row(h,...items.map((v,i)=>cell(v,size,fill,bold,'444444',widths[i])));
    for(let offset=0;offset<r.reserve.length;offset+=max){
      const names=r.reserve.slice(offset,offset+max);
      const rows=[
        grid(15,['اسم النموذج','كشف احتياط الملاحظين اليومي','رقم النموذج','٢٥'],[16,56,17,11],'009699',8,true),
        band(7,white),
        grid(15,['اليوم',ExamEngine.days[ExamEngine.weekday(r.date)],'التاريخ',date,'الفترة',r.j?'الثانية':'الأولى'],[13,17,15,22,15,18]),
        band(8,white),grid(19,['م','اسم المعلم','الحالة','التوقيع'],widths,'D9FAFA',8,true),
        ...names.map((name,i)=>grid(18.75,[offset+i+1,name,'احتياط',''],widths,white,8,true))
      ];
      if(offset+names.length===r.reserve.length)rows.push(
        grid(18,['إجمالي معلمي الاحتياط',r.reserve.length,'وقت الاختبار','⁦'+r.start+' – '+r.end+'⁩'],[32,10,25,33],'D9FAFA',8,true),
        band(7,white),row(17,cell('مدير المدرسة',8,white,true,'',19),cell(p.roles[0],8,white,false,'',39),cell('التوقيع   ........................',8,white,false,'',42)),
        row(14,cell('يحفظ بملف أعمال الاختبارات.',7,white,false,'',36),cell('',7,white,false,'',64)));
      const page=sheet('reserve',rows);
      page.officialHead=true;page.reserve=true;page.examDate=r.date;
      page.header={school:p.school,year:/[0-9٠-٩]$/.test(p.year)?p.year+' هـ':p.year,term:p.term,round:p.round};
      result.push(page);
    }
    return result;
  }
  function build(p,groups,runs,key,hijri){
    const pages=[],title=[p.name,p.term&&'الفصل الدراسي '+p.term,p.year].filter(Boolean).join('   ·   ');
    const room=g=>g.place||'........................';
    const school=p.school||'المدرسة';
    const grade=g=>g+' ال'+ExamEngine.stages[p.stage];
    const section=s=>ExamEngine.short(p.rooms[s.r]?.name||'')||grade(s.grade);
    const heading=name=>[band(2,white),band(1,white),band(1,white),row(19,cell(name,12,white,true,'444444')),text(15,title,9)];
    const chunks=(data,size,fn)=>{
      for(let i=0;i<data.length;i+=size)fn(data.slice(i,i+size),i,'صفحة '+(i/size+1)+' من '+Math.ceil(data.length/size));
    };
    if(key==='pack')return ['summary','register','labels','doors'].flatMap(k=>build(p,groups,runs,k,hijri));
    if(key==='register'){
      for(const {g,run:r,grade:level,subject,date} of ExamEngine.checkCalls(ExamEngine.rollCalls(p,groups,runs))){
        const students=g.members.filter(s=>s.grade===level);
        chunks(students,22,(part,offset,page)=>{
          const widths=[7,16,37,15,25];
          pages.push(sheet(key,[
            ...heading(titles[key]),
            line(20,['اللجنة '+g.n,'المقر  '+room(g),'عدد الطلاب  '+students.length],[26,48,26],10,true),
            line(19,[subject,grade(level)],[53,47],11,true),
            line(18,[ExamEngine.days[ExamEngine.weekday(date)],hijri(date),'الفترة '+(r.j+1),r.start],[24,32,24,20],9),
            band(6,white),line(18,['م','رقم الجلوس','اسم الطالب','الفصل','توقيع الطالب'],widths,9,true),
            ...part.map((s,i)=>{
              const entry=line(17,[offset+i+1,s.seat,s.name,section(s),''],widths,9);
              entry.cells[2].student=true;return entry;
            }),
            text(23,'اسم الملاحظ   ............................................                 التوقيع   ............................',9),
            text(13,page,8)
          ]));
        });
      }
    }else if(key==='summary'){
      const count=groups.reduce((a,g)=>a+g.members.length,0);
      const widths=[19,30,17,17,17];
      chunks(groups,21,(part,offset,page)=>pages.push(sheet(key,[
        ...heading(titles[key]),
        line(23,['اللجان   '+groups.length,'اللجان الخاصة   '+groups.filter(g=>g.special).length,'الطلاب   '+count],[33,34,33],10,true),
        band(8,white),line(20,['اللجنة','المقر','أول رقم','آخر رقم','الطلاب'],widths,9,true),
        ...part.map(g=>line(19,['اللجنة '+g.n,room(g),g.members[0]?.seat??'—',g.members.at(-1)?.seat??'—',g.members.length],widths,9)),
        text(23,'مدير المدرسة   '+(p.roles[0]||'..........................')+'                 التوقيع   ............................',9),
        text(13,page,8)
      ])));
    }else if(key==='labels'){
      chunks(groups.flatMap(g=>g.members.map(s=>({s,g}))),12,part=>{
        const rows=[];
        for(let j=0;j<part.length;j+=2){
          const pair=(height,make)=>{
            const data=[part[j],part[j+1]].flatMap(x=>x?make(x):[cell('',1,white,false,'',49)]);
            const left=part[j+1]?data.length/2:1;
            data.splice(data.length-left,0,cell('',1,white,false,'',2));
            rows.push(row(height,...data));
          };
          pair(15,()=>[cell(school,8,light,true,teal,49)]);
          pair(20,({s})=>[{...cell(s.name,10,white,true,teal,49),student:true}]);
          pair(26,({s,g})=>[cell('رقم الجلوس',9,white,false,teal,15),cell(s.seat,16,'FCF6E9',true,teal,16),cell('اللجنة '+g.n,10,white,true,teal,18)]);
          pair(19,({s,g})=>[cell('الفصل  '+section(s),8,white,false,teal,22),cell('المقر  '+room(g),8,white,false,teal,27)]);
          if(j+2<part.length)rows.push(band(9,white));
        }
        pages.push(sheet(key,rows));
      });
    }else if(key==='doors'){
      for(const g of groups){
        const ranges=[];
        for(const {seat} of g.members){
          if(ranges.at(-1)?.[1]===seat-1)ranges.at(-1)[1]=seat;
          else ranges.push([seat,seat]);
        }
        const seats=ranges.map(([a,b])=>a===b?a:a+'–'+b).join('، ');
        const rows=[
          band(6,teal),band(2,gold),text(39,'المملكة العربية السعودية    •    وزارة التعليم',13,true),
          text(34,school,22,true),text(26,title,14),band(3,gold),
          text(105,'اللجنة '+g.n,66,true,light),band(3,gold),
          line(35,['مقر اللجنة','عدد الطلاب'],[63,37],16,true),
          line(65,[room(g),g.members.length],[63,37],32),
          text(37,ranges.length>1?(seats.length>60?'أرقام الجلوس حسب كشف اللجنة':'أرقام الجلوس  '+seats):g.members.length>1?'أرقام الجلوس من '+g.members[0].seat+' إلى '+g.members.at(-1).seat:
            g.members.length?'رقم الجلوس  '+g.members[0].seat:'',15,true),band(2,gold),band(6,teal)
        ];
        pages.push(sheet(key,rows,true));
      }
    }
    for(const pg of pages)if(pg.kind==='register'||pg.kind==='summary'){
      pg.officialHead=true;
      pg.header={school,year:/[0-9٠-٩]$/.test(p.year)?p.year+' هـ':p.year,term:p.term,round:p.round};
      for(const r of pg.rows)for(const c of r.cells){c.fill=white;if(c.line)c.line='444444'}
    }
    return pages;
  }
  const total=page=>page.rows.reduce((s,r)=>s+r.height,0);
  const inset=page=>page.n===42||page.officialHead?30.5:page.kind==='doors'?26:20;
  const top=page=>page.n===42?136:page.officialHead?65:['doors','labels'].includes(page.kind)?(page.h-total(page))/2:21;
  function layout(page){
    const shapes=[],margin=inset(page),width=page.w-2*margin;
    let y=top(page);
    if(page.kind==='doors')for(const [gap,color,stroke] of [[10,teal,2],[15,gold,.9]])
      shapes.push({x:margin-gap,y:y-gap,w:width+2*gap,h:total(page)+2*gap,line:color,stroke});
    for(const r of page.rows){
      let x=page.w-margin;
      for(const c of r.cells){
        const w=width*c.width/100;
        x-=w;
        if(c.line||c.fill!==white)shapes.push({x,y,w,h:r.height,line:c.line,fill:c.fill});
        if(c.text)page.fields.push({x:x+w/2,y:y+r.height/2,w:w-4,text:c.text,size:c.size,bold:c.bold,student:c.student,wrap:c.wrap,boxHeight:r.height});
      }
      y+=r.height;
    }
    return shapes;
  }
  function word(page,writeField){
    const twips=x=>Math.round(x*20/.72);
    const width=twips(page.w-inset(page)*2),pos=new Set([0]);
    for(const r of page.rows){
      let x=0;for(const c of r.cells)pos.add(x+=c.width);
    }
    const marks=[...pos].sort((a,b)=>a-b),at=x=>Math.round(width*x/100);
    const grid=marks.slice(1).map((x,i)=>'<w:gridCol w:w="'+(at(x)-at(marks[i]))+'"/>').join('');
    const edges=(color,style='single',size=5)=>['top','left','bottom','right'].map(k=>'<w:'+k+' w:val="'+style+'" w:sz="'+size+'" w:color="'+color+'"/>').join('');
    const rows=page.rows.map(r=>{
      let x=0;
      const contents=r.cells.map(c=>{
        const from=x;x+=c.width;
        const span=marks.indexOf(x)-marks.indexOf(from),w=at(x)-at(from);
        const run=writeField({...c,w:w*.036-4,boxHeight:r.height},0);
        return '<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="dxa"/><w:gridSpan w:val="'+span+'"/>'+
          (c.line?'<w:tcBorders>'+edges(c.line)+'</w:tcBorders>':'')+
          '<w:shd w:val="clear" w:fill="'+c.fill+'"/><w:vAlign w:val="center"/></w:tcPr>'+
          '<w:p><w:pPr><w:bidi/><w:spacing w:before="0" w:after="0" w:line="'+twips(Math.min(r.height,c.student||c.wrap?c.size*1.04:c.size*1.32))+'" w:lineRule="exact"/><w:jc w:val="center"/><w:rPr><w:sz w:val="2"/><w:szCs w:val="2"/></w:rPr></w:pPr>'+run+'</w:p></w:tc>';
      }).join('');
      return '<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="'+twips(r.height)+'" w:hRule="exact"/></w:trPr>'+contents+'</w:tr>';
    }).join('');
    const table='<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="'+width+'" w:type="dxa"/><w:jc w:val="center"/><w:tblLayout w:type="fixed"/><w:tblCellMar>'+['top','left','bottom','right'].map(k=>'<w:'+k+' w:w="0" w:type="dxa"/>').join('')+'</w:tblCellMar></w:tblPr><w:tblGrid>'+grid+'</w:tblGrid>'+rows+'</w:tbl>';
    const frame=page.kind==='doors'?'<w:pgBorders w:offsetFrom="page">'+edges(teal,'double',12).replaceAll(' w:sz=',' w:space="24" w:sz=')+'</w:pgBorders>':'';
    const sect='<w:sectPr><w:pgSz w:w="'+twips(page.w)+'" w:h="'+twips(page.h)+'" w:orient="'+(page.w>page.h?'landscape':'portrait')+'"/><w:pgMar w:top="'+twips(page.officialHead?13:top(page))+'" w:bottom="200" w:left="360" w:right="360" w:header="0" w:footer="0" w:gutter="0"/>'+frame+'<w:bidi/></w:sectPr>';
    return [table,sect];
  }
  return {titles,build,layout,word,weeklyRegister,reserveSheets};
})();
