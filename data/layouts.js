// Classic script supports file://. Import/export uses these same objects as JSON.
window.SEAT_LAYOUTS = (() => {
  const result = [];
  function tables(id, name, shape, cols, rows, count, seatsPerTable) {
    const desks = [], seats = [];
    for (let i = 0; i < count; i++) {
      const x = (i % cols + .5) * 1200 / cols, y = (Math.floor(i / cols) + .5) * 800 / rows;
      const w = 1200 / cols * .38, h = 800 / rows * .32;
      desks.push({ x, y, width:w, height:h, shape, label:String(i+1) });
      for (let j=0;j<seatsPerTable;j++) {
        if (id === 'rect4') {
          // Clockwise: two front, two right, two back, two left.
          const offsets=[[-75,-h/2-36],[75,-h/2-36],
            [w/2+80,-32],[w/2+80,32],
            [75,h/2+36],[-75,h/2+36],
            [-w/2-80,32],[-w/2-80,-32]];
          const [dx,dy]=offsets[j];
          seats.push({id:`t${i+1}s${j+1}`,x:x+dx,y:y+dy});
          continue;
        }
        if (shape === 'hexagon') {
          // One card beside each edge, clockwise from the top. The side
          // cards clear the sloping edges while staying close to the table.
          const offsets = [[0,-h/2-34],[w*.375+78,-h/4-10],
            [w*.375+78,h/4+10],[0,h/2+34],
            [-w*.375-78,h/4+10],[-w*.375-78,-h/4-10]];
          const [dx,dy] = offsets[j];
          seats.push({id:`t${i+1}s${j+1}`,x:x+dx,y:y+dy});
          continue;
        }
        const half = seatsPerTable/2, side = j < half ? -1 : 1, k = j % half;
        seats.push({id:`t${i+1}s${j+1}`,x:x+(k-(half-1)/2)*150,y:y+side*(h/2+38)});
      }
    }
    result.push({id,name,desks,seats});
  }
  tables('hex4','Hexagon X4','hexagon',2,2,4,6);
  tables('rect4','Rectangle X4','rectangle',2,2,4,8);
  const groupDesks=[],groupSeats=[];
  for(let i=0;i<6;i++){
    const x=200+(i%3)*400,y=200+Math.floor(i/3)*400;
    groupDesks.push({x,y,width:88,height:200,shape:'rectangle',label:String(i+1)});
    // Three seats along each long side; no seats at the short ends.
    const offsets=[[120,-64],[120,0],[120,64],[-120,64],[-120,0],[-120,-64]];
    offsets.forEach(([dx,dy],j)=>groupSeats.push({id:`t${i+1}s${j+1}`,x:x+dx,y:y+dy}));
  }
  result.push({id:'deskGroups6',name:'6-Desk Groups X6',desks:groupDesks,seats:groupSeats});
  tables('semi8','Semihexagon X8','semihexagon',2,4,8,4);
  const desks=[], seats=[];
  for(let r=0;r<6;r++) for(let c=0;c<6;c++) {
    const x=100+c*200,y=65+r*130;
    desks.push({x,y:y+32,width:150,height:42,shape:'rectangle',label:''});
    seats.push({id:`r${r+1}c${c+1}`,x,y});
  }
  result.push({id:'columns6',name:'6 Columns',desks,seats});
  // Seat cards are 144 units wide: paired centers touch, with 112-unit aisles.
  const doubleDesks=[],doubleSeats=[];
  for(let r=0;r<6;r++)for(let c=0;c<6;c++){
    const x=200+Math.floor(c/2)*400+(c%2===0?-72:72),y=65+r*130;
    doubleDesks.push({x,y:y+32,width:144,height:42,shape:'rectangle',label:''});
    doubleSeats.push({id:`r${r+1}c${c+1}`,x,y});
  }
  result.push({id:'doubleColumns3',name:'3 Double Columns',kind:'columns',desks:doubleDesks,seats:doubleSeats});
  const squareDesks=[],squareSeats=[];
  for(let i=0;i<9;i++){
    const x=200+(i%3)*400,y=140+Math.floor(i/3)*250;
    squareDesks.push({x,y,width:90,height:120,shape:'rectangle',label:String(i+1)});
    // Two stacked seats on each long side; the short ends stay clear.
    [[120,-35],[120,35],[-120,35],[-120,-35]].forEach(([dx,dy],j)=>
      squareSeats.push({id:`t${i+1}s${j+1}`,x:x+dx,y:y+dy}));
  }
  result.push({id:'square12',name:'Square X12',desks:squareDesks,seats:squareSeats});
  return result;
})();
