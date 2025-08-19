
    // ===== Utilities =====
    const fmt = (n)=> Number(n||0).toLocaleString();
    const todayISO = ()=> new Date().toISOString().slice(0,10);
    const uid = ()=> Math.random().toString(36).slice(2) + Date.now().toString(36);

    // ===== Storage Layer =====
    const STORAGE_KEY = 'fitnessData';
    const GOAL_KEY = 'fitnessGoals';

    function loadEntries(){
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      } catch { return []; }
    }
    function saveEntries(entries){
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    }
    function loadGoals(){
      try {
        return JSON.parse(localStorage.getItem(GOAL_KEY) || '{}');
      } catch { return {}; }
    }
    function saveGoals(goals){
      localStorage.setItem(GOAL_KEY, JSON.stringify(goals));
    }

    // ===== State =====
    let entries = loadEntries();
    let goals = Object.assign({steps:10000, mins:30, cal:500}, loadGoals());
    let chart;

    // ===== UI Elements =====
    const stepsTodayEl = document.getElementById('stepsToday');
    const minsTodayEl  = document.getElementById('minsToday');
    const calTodayEl   = document.getElementById('calToday');
    const stepsBar     = document.getElementById('stepsBar');
    const minsBar      = document.getElementById('minsBar');
    const calBar       = document.getElementById('calBar');
    const weekSummary  = document.getElementById('weekSummary');
    const goalSummary  = document.getElementById('goalSummary');
    const todayLabel   = document.getElementById('todayLabel');

    const entryForm = document.getElementById('entryForm');
    const resetFormBtn = document.getElementById('resetFormBtn');
    const goalForm  = document.getElementById('goalForm');
    const clearAllBtn = document.getElementById('clearAllBtn');

    const entriesBody = document.getElementById('entriesBody');
    const goalSteps = document.getElementById('goalSteps');
    const goalMins = document.getElementById('goalMins');
    const goalCal = document.getElementById('goalCal');
    const dateInput = document.getElementById('date');
    const stepsInput = document.getElementById('steps');
    const typeInput = document.getElementById('type');
    const durationInput = document.getElementById('duration');
    const caloriesInput = document.getElementById('calories');

    // ===== Toast =====
    const toastEl = document.getElementById('toast');
    function toast(msg){
      toastEl.textContent = msg;
      toastEl.classList.add('show');
      setTimeout(()=> toastEl.classList.remove('show'), 1800);
    }

    // ===== Init =====
    function init(){
      todayLabel.textContent = new Date().toLocaleDateString(undefined, {weekday:'long', year:'numeric', month:'short', day:'numeric'});
      dateInput.value = todayISO();
      goalSteps.value = goals.steps;
      goalMins.value = goals.mins;
      goalCal.value = goals.cal;
      render();
    }

    // ===== Compute Aggregations =====
    function sumByDate(date){
      const day = entries.filter(e => e.date === date);
      return {
        steps: day.reduce((a,b)=> a + Number(b.steps||0), 0),
        mins:  day.reduce((a,b)=> a + Number(b.duration||0), 0),
        cal:   day.reduce((a,b)=> a + Number(b.calories||0), 0),
      };
    }

    function lastNDays(n=7){
      const days = [];
      const now = new Date();
      for(let i=n-1;i>=0;i--){
        const d = new Date(now);
        d.setDate(now.getDate()-i);
        days.push(d.toISOString().slice(0,10));
      }
      return days;
    }

    function aggregateWeek(){
      const days = lastNDays(7);
      const arr = days.map(d => ({ date:d, ...sumByDate(d) }));
      const totals = arr.reduce((a,b)=>({
        steps: a.steps + b.steps, mins: a.mins + b.mins, cal: a.cal + b.cal
      }), {steps:0, mins:0, cal:0});
      return { days, arr, totals };
    }

    // ===== Rendering =====
    function renderDashboard(){
      const today = todayISO();
      const sums = sumByDate(today);

      stepsTodayEl.textContent = fmt(sums.steps);
      minsTodayEl.textContent = fmt(sums.mins);
      calTodayEl.textContent = fmt(sums.cal);

      stepsBar.style.width = Math.min(100, (sums.steps / Math.max(1, goals.steps))*100) + '%';
      minsBar.style.width  = Math.min(100, (sums.mins  / Math.max(1, goals.mins))*100) + '%';
      calBar.style.width   = Math.min(100, (sums.cal   / Math.max(1, goals.cal))*100) + '%';

      const {arr, totals} = aggregateWeek();
      const avgSteps = Math.round(totals.steps/7);
      const avgMins = Math.round(totals.mins/7);
      const avgCal = Math.round(totals.cal/7);
      weekSummary.textContent = `Totals: ${fmt(totals.steps)} steps · ${fmt(totals.mins)} mins · ${fmt(totals.cal)} cal | Daily avg: ${fmt(avgSteps)} steps, ${fmt(avgMins)} mins, ${fmt(avgCal)} cal`;

      goalSummary.textContent = `${fmt(goals.steps)} steps · ${fmt(goals.mins)} mins · ${fmt(goals.cal)} cal per day`;

      const labels = arr.map(x => x.date.slice(5));
      const stepsData = arr.map(x => x.steps);
      const calData = arr.map(x => x.cal);

      const ds = [
        {label:'Steps', data: stepsData, borderColor:'#3b82f6', backgroundColor:'rgba(59,130,246,.15)', tension:.35, fill:true},
        {label:'Calories', data: calData, borderColor:'#f59e0b', backgroundColor:'rgba(245,158,11,.15)', tension:.35, fill:true, yAxisID:'y1'},
      ];

      if (chart) {
        chart.data.labels = labels;
        chart.data.datasets[0].data = stepsData;
        chart.data.datasets[1].data = calData;
        chart.update();
      } else {
        chart = new Chart(document.getElementById('trendChart'), {
          type:'line',
          data:{ labels, datasets: ds },
          options:{
            responsive:true,
            interaction:{ mode:'index', intersect:false },
            scales:{
              y: { title:{display:true, text:'Steps'}, grid:{color:'rgba(148,163,184,.15)'} },
              y1:{ position:'right', title:{display:true, text:'Calories'}, grid:{drawOnChartArea:false} }
            },
            plugins:{
              legend:{labels:{color:'#cbd5e1'}},
              tooltip:{callbacks:{
                label: (ctx)=> `${ctx.dataset.label}: ${fmt(ctx.parsed.y)}`
              }}
            }
          }
        });
      }
    }

    function renderEntries(){
      const rows = [...entries].sort((a,b)=> a.date===b.date ? (b.id>a.id?1:-1) : (a.date<b.date?1:-1));
      entriesBody.innerHTML = rows.map(e => `
        <tr>
          <td>${e.date}</td>
          <td>${fmt(e.steps || 0)}</td>
          <td>${e.type || '—'}</td>
          <td>${fmt(e.duration || 0)}</td>
          <td>${fmt(e.calories || 0)}</td>
          <td>
            <div class="table-actions">
              <button class="secondary" data-edit="${e.id}">Edit</button>
              <button class="danger" data-del="${e.id}">Delete</button>
            </div>
          </td>
        </tr>
      `).join('');

      entriesBody.querySelectorAll('[data-del]').forEach(btn=>{
        btn.addEventListener('click', ()=>{
          const id = btn.getAttribute('data-del');
          if (confirm('Delete this entry?')) {
            entries = entries.filter(x => x.id !== id);
            saveEntries(entries);
            render();
            toast('Entry deleted');
          }
        });
      });

      entriesBody.querySelectorAll('[data-edit]').forEach(btn=>{
        btn.addEventListener('click', ()=>{
          const id = btn.getAttribute('data-edit');
          const e = entries.find(x => x.id === id);
          if (!e) return;
          dateInput.value = e.date;
          stepsInput.value = e.steps || '';
          typeInput.value = e.type || '';
          durationInput.value = e.duration || '';
          caloriesInput.value = e.calories || '';
          entryForm.setAttribute('data-editing', id);
          toast('Editing mode: update fields and click Save Entry');
        });
      });
    }

    function render(){
      renderDashboard();
      renderEntries();
    }

    // ===== Form Handlers =====
    entryForm.addEventListener('submit', (ev)=>{
      ev.preventDefault();
      const data = {
        date: dateInput.value || todayISO(),
        steps: Number(stepsInput.value || 0),
        type: typeInput.value || '',
        duration: Number(durationInput.value || 0),
        calories: Number(caloriesInput.value || 0),
      };
      const editingId = entryForm.getAttribute('data-editing');
      if (editingId){
        entries = entries.map(e => e.id === editingId ? {...e, ...data} : e);
        entryForm.removeAttribute('data-editing');
        toast('Entry updated');
      } else {
        entries.push({ id: uid(), ...data });
        toast('Entry saved');
      }
      saveEntries(entries);
      entryForm.reset();
      dateInput.value = todayISO();
      render();
    });

    resetFormBtn.addEventListener('click', ()=>{
      entryForm.reset();
      entryForm.removeAttribute('data-editing');
      dateInput.value = todayISO();
    });

    goalForm.addEventListener('submit', (ev)=>{
      ev.preventDefault();
      goals = {
        steps: Number(goalSteps.value || 0),
        mins: Number(goalMins.value || 0),
        cal: Number(goalCal.value || 0),
      };
      saveGoals(goals);
      renderDashboard();
      toast('Goals updated');
    });

    clearAllBtn.addEventListener('click', ()=>{
      if (confirm('This will delete all entries and reset goals. Continue?')){
        entries = [];
        saveEntries(entries);
        goals = {steps:10000, mins:30, cal:500};
        saveGoals(goals);
        goalSteps.value = goals.steps;
        goalMins.value = goals.mins;
        goalCal.value = goals.cal;
        render();
        toast('All data cleared');
      }
    });

    // Init
    init();




    document.getElementById("exportPdfBtn").addEventListener("click", function() {
    let entries = JSON.parse(localStorage.getItem("fitnessData") || "[]");
    if (!entries.length) {
        alert("No fitness data found!");
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    doc.setFontSize(16);
    doc.text("Fitness Data Export", 14, 20);

    doc.setFontSize(12);
    const headers = ["Date", "Steps", "Type", "Minutes", "Calories"];
    const rows = entries.map(e => [
        e.date || "",
        e.steps || 0,
        e.type || "",
        e.duration || 0,
        e.calories || 0
    ]);

    // Draw table manually
    let startY = 30;
    const rowHeight = 8;

    // Draw header
    headers.forEach((h, i) => {
        doc.setFont(undefined, "bold");
        doc.text(h, 14 + i*35, startY);
    });

    // Draw rows
    startY += rowHeight;
    rows.forEach(row => {
        row.forEach((cell, i) => {
            doc.setFont(undefined, "normal");
            doc.text(cell.toString(), 14 + i*35, startY);
        });
        startY += rowHeight;
        if (startY > 280) {  // Create new page if needed
            doc.addPage();
            startY = 20;
        }
    });

    doc.save("fitnessData.pdf");
});
