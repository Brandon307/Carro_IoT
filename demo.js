// ==========================================================
//           DEMOS.JS - Gestión de Demos Guardadas
// ==========================================================

const LOCAL_STORAGE_KEY = `iot_demos_${DISPOSITIVO_ID}`;
let demosGuardadas = [];
let demoSeleccionada = null;
let ejecucionEnCurso = false;

// ==========================================================
//           CARGAR Y MOSTRAR DEMOS
// ==========================================================

async function cargarDemosGuardadas() {
    try {
        const demosJSON = localStorage.getItem(LOCAL_STORAGE_KEY);
        
        if (demosJSON) {
            demosGuardadas = JSON.parse(demosJSON);
            actualizarListaDemosUI();
        } else {
            demosGuardadas = [];
            actualizarListaDemosUI();
        }
        
    } catch (error) {
        console.error('Error cargando demos:', error);
        demosGuardadas = [];
        actualizarListaDemosUI();
    }
}

function actualizarListaDemosUI() {
    const listaDemos = document.getElementById('lista-demos');
    const sinDemosAlert = document.getElementById('sin-demos');
    const demoControls = document.getElementById('demo-controls');
    
    if (!listaDemos) return;
    
    // Limpiar lista
    listaDemos.innerHTML = '';
    
    if (demosGuardadas.length === 0) {
        if (sinDemosAlert) sinDemosAlert.style.display = 'block';
        if (demoControls) demoControls.style.display = 'none';
        return;
    }
    
    if (sinDemosAlert) sinDemosAlert.style.display = 'none';
    
    // Agregar cada demo a la lista
    demosGuardadas.forEach(demo => {
        const demoElement = document.createElement('a');
        demoElement.href = '#';
        demoElement.className = 'list-group-item list-group-item-action';
        demoElement.dataset.demoId = demo.id;
        
        const fecha = new Date(demo.fecha);
        const fechaFormateada = fecha.toLocaleDateString('es-MX', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
        
        const numPasos = demo.secuencia ? demo.secuencia.length : 0;
        
        demoElement.innerHTML = `
            <div class="d-flex w-100 justify-content-between">
                <h6 class="mb-1">${demo.nombre || `Demo ${demo.id}`}</h6>
                <small>${numPasos} pasos</small>
            </div>
            <small class="text-muted">${fechaFormateada}</small>
        `;
        
        demoElement.addEventListener('click', (e) => {
            e.preventDefault();
            seleccionarDemo(demo);
        });
        
        listaDemos.appendChild(demoElement);
    });
}

function seleccionarDemo(demo) {
    demoSeleccionada = demo;
    
    // Actualizar controles
    document.getElementById('demo-nombre').textContent = demo.nombre || `Demo ${demo.id}`;
    document.getElementById('demo-pasos').textContent = `${demo.secuencia?.length || 0} pasos`;
    
    const fecha = new Date(demo.fecha);
    document.getElementById('demo-fecha').textContent = fecha.toLocaleDateString('es-MX', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
    
    // Mostrar controles
    document.getElementById('demo-controls').style.display = 'block';
}

// ==========================================================
//           EJECUCIÓN DE DEMOS
// ==========================================================

async function ejecutarDemoSeleccionada() {
    if (!demoSeleccionada || ejecucionEnCurso) return;
    
    if (!demoSeleccionada.secuencia || demoSeleccionada.secuencia.length === 0) {
        mostrarToast('Esta demo no tiene pasos para ejecutar', 'warning');
        return;
    }
    
    ejecucionEnCurso = true;
    
    // Mostrar barra de progreso
    const ejecucionInfo = document.getElementById('ejecucion-info');
    const progressBar = document.getElementById('progress-bar');
    const ejecucionTexto = document.getElementById('ejecucion-texto');
    
    if (ejecucionInfo) ejecucionInfo.style.display = 'block';
    
    try {
        for (let i = 0; i < demoSeleccionada.secuencia.length; i++) {
            if (!ejecucionEnCurso) break;
            
            const paso = demoSeleccionada.secuencia[i];
            const porcentaje = ((i + 1) / demoSeleccionada.secuencia.length) * 100;
            
            // Actualizar UI
            if (progressBar) {
                progressBar.style.width = `${porcentaje}%`;
            }
            
            if (ejecucionTexto) {
                ejecucionTexto.textContent = `Paso ${i + 1}/${demoSeleccionada.secuencia.length}`;
            }
            
            // Enviar movimiento
            enviarMovimiento(paso);
            
            // Esperar 1.5 segundos
            await new Promise(resolve => setTimeout(resolve, 1500));
        }
        
        if (ejecucionEnCurso) {
            mostrarToast(`Demo "${demoSeleccionada.nombre}" completada`, 'success');
        }
        
    } catch (error) {
        console.error('Error ejecutando demo:', error);
        mostrarToast('Error ejecutando la demo', 'error');
    } finally {
        ejecucionEnCurso = false;
        if (ejecucionInfo) ejecucionInfo.style.display = 'none';
        if (progressBar) {
            progressBar.style.width = '0%';
        }
    }
}

function detenerEjecucionDemo() {
    ejecucionEnCurso = false;
    mostrarToast('Ejecución detenida', 'warning');
}

function eliminarDemoSeleccionada() {
    if (!demoSeleccionada) return;
    
    if (confirm(`¿Eliminar la demo "${demoSeleccionada.nombre}"?`)) {
        // Filtrar la demo seleccionada
        demosGuardadas = demosGuardadas.filter(d => d.id !== demoSeleccionada.id);
        
        // Guardar en localStorage
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(demosGuardadas));
        
        // Actualizar UI
        actualizarListaDemosUI();
        demoSeleccionada = null;
        document.getElementById('demo-controls').style.display = 'none';
        
        mostrarToast('Demo eliminada', 'success');
    }
}

// ==========================================================
//           EVENT LISTENERS PARA MODO AUTÓNOMO
// ==========================================================

document.addEventListener('DOMContentLoaded', () => {
    // Solo inicializar si existe la sección de demos
    if (document.getElementById('lista-demos')) {
        cargarDemosGuardadas();
        
        // Configurar botones si existen
        const btnEjecutar = document.getElementById('btn-ejecutar-demo');
        const btnDetener = document.getElementById('btn-detener-demo');
        const btnEliminar = document.getElementById('btn-eliminar-demo');
        
        if (btnEjecutar) {
            btnEjecutar.addEventListener('click', ejecutarDemoSeleccionada);
        }
        
        if (btnDetener) {
            btnDetener.addEventListener('click', detenerEjecucionDemo);
        }
        
        if (btnEliminar) {
            btnEliminar.addEventListener('click', eliminarDemoSeleccionada);
        }
    }
});