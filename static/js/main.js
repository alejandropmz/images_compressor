
const images = [];
let quality = 0.7;
let isCompressing = false;

// DOM refs
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const dropTitle = document.getElementById('dropTitle');
const settingsSection = document.getElementById('settingsSection');
const settingsToggle = document.getElementById('settingsToggle');
const settingsPanel = document.getElementById('settingsPanel');
const chevronDown = document.getElementById('chevronDown');
const chevronUp = document.getElementById('chevronUp');
const qualitySlider = document.getElementById('qualitySlider');
const qualityValue = document.getElementById('qualityValue');
const compressBtn = document.getElementById('compressBtn');
const compressBtnText = document.getElementById('compressBtnText');
const downloadAllBtn = document.getElementById('downloadAllBtn');
const clearBtn = document.getElementById('clearBtn');
const imageGrid = document.getElementById('imageGrid');
const headerStats = document.getElementById('headerStats');

function formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function updateStats() {
    const total = images.length;
    const doneCount = images.filter(i => i.status === 'done').length;
    const pendingCount = images.filter(i => i.status === 'pending' || i.status === 'error').length;
    const totalOriginal = images.reduce((s, i) => s + i.originalSize, 0);
    const totalCompressed = images.filter(i => i.compressedSize).reduce((s, i) => s + i.compressedSize, 0);
    const savings = totalOriginal > 0 ? Math.round((1 - totalCompressed / totalOriginal) * 100) : 0;

    document.getElementById('statCount').textContent = total;
    document.getElementById('statOriginal').textContent = formatBytes(totalOriginal);
    document.getElementById('statCompressed').textContent = formatBytes(totalCompressed);
    document.getElementById('statSavings').textContent = savings + '%';

    headerStats.textContent = total + ' imagen' + (total !== 1 ? 'es' : '') + (doneCount > 0 ? ' \u00b7 ' + savings + '% ahorrado' : '');

    compressBtnText.textContent = pendingCount > 0 ? 'Comprimir ' + pendingCount : 'Comprimir';
    compressBtn.disabled = pendingCount === 0 || isCompressing;
    downloadAllBtn.style.display = doneCount > 0 ? 'inline-flex' : 'none';
    settingsSection.style.display = total > 0 ? 'block' : 'none';
}

function createCard(item) {
    const card = document.createElement('div');
    card.className = 'image-card';
    card.id = 'card-' + item.id;

    const savingsPercent = item.compressedSize !== null
        ? Math.round((1 - item.compressedSize / item.originalSize) * 100)
        : 0;

    card.innerHTML = `
        <div class="image-preview ${item.status === 'compressing' ? 'compressing' : ''}">
          <img src="${item.status === 'done' && item.compressedUrl ? item.compressedUrl : item.originalUrl}" alt="${item.name}" />
          ${item.status === 'compressing' ? '<div class="image-overlay"><div class="spinner"></div></div>' : ''}
          ${item.status === 'error' ? '<div class="error-overlay">Error al comprimir</div>' : ''}
          ${item.status === 'done' ? '<div class="savings-badge"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2.5" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" d="m4.5 12.75 6 6 9-13.5" /></svg>-' + savingsPercent + '%</div>' : ''}
          <button class="remove-btn" data-id="${item.id}">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div class="image-info">
          <div class="image-name" title="${item.name}">${item.name}</div>
          <div class="image-meta">
            <span class="image-size">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0 0 22.5 18.75V5.25A2.25 2.25 0 0 0 20.25 3H3.75A2.25 2.25 0 0 0 1.5 5.25v13.5A2.25 2.25 0 0 0 3.75 21Z" /></svg>
              ${formatBytes(item.originalSize)}
            </span>
            ${item.compressedSize !== null ? '<span class="image-savings">-' + savingsPercent + '%</span>' : ''}
          </div>
          ${item.status === 'done' ? '<button class="download-btn" data-id="' + item.id + '"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12M12 16.5V3" /></svg>Descargar</button>' : ''}
        </div>
      `;

    card.querySelector('.remove-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        removeImage(item.id);
    });

    const dlBtn = card.querySelector('.download-btn');
    if (dlBtn) {
        dlBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            downloadOne(item.id);
        });
    }

    return card;
}

function renderGrid() {
    imageGrid.innerHTML = '';
    images.forEach(item => {
        imageGrid.appendChild(createCard(item));
    });
    updateStats();
}

function addFiles(files) {
    Array.from(files)
        .filter(f => f.type.startsWith('image/'))
        .forEach(f => {
            images.push({
                id: crypto.randomUUID(),
                file: f,
                originalUrl: URL.createObjectURL(f),
                compressedUrl: null,
                originalSize: f.size,
                compressedSize: null,
                status: 'pending',
                name: f.name,
            });
        });
    renderGrid();
}

function removeImage(id) {
    const idx = images.findIndex(i => i.id === id);
    if (idx === -1) return;
    URL.revokeObjectURL(images[idx].originalUrl);
    if (images[idx].compressedUrl) URL.revokeObjectURL(images[idx].compressedUrl);
    images.splice(idx, 1);
    renderGrid();
}

function compressImage(item) {
    return new Promise(resolve => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            const ctx = canvas.getContext('2d');
            if (!ctx) { resolve({ ...item, status: 'error' }); return; }
            ctx.drawImage(img, 0, 0);
            canvas.toBlob(blob => {
                if (!blob) { resolve({ ...item, status: 'error' }); return; }
                const url = URL.createObjectURL(blob);
                resolve({
                    ...item,
                    compressedUrl: url,
                    compressedSize: blob.size,
                    status: 'done',
                });
            }, 'image/jpeg', quality);
        };
        img.onerror = () => resolve({ ...item, status: 'error' });
        img.src = item.originalUrl;
    });
}

async function compressAll() {
    if (isCompressing) return;
    isCompressing = true;
    const pending = images.filter(i => i.status === 'pending' || i.status === 'error');

    for (const item of pending) {
        item.status = 'compressing';
        renderGrid();

        const result = await compressImage(item);
        Object.assign(item, {
            compressedUrl: result.compressedUrl,
            compressedSize: result.compressedSize,
            status: result.status,
        });
        renderGrid();
    }

    isCompressing = false;
    updateStats();
}

function downloadOne(id) {
    const item = images.find(i => i.id === id);
    if (!item || !item.compressedUrl) return;
    const a = document.createElement('a');
    a.href = item.compressedUrl;
    a.download = 'compressed_' + item.name.replace(/\.[^.]+$/, '.jpg');
    a.click();
}
async function downloadAll() {
    // 1. Inicializar JSZip
    const zip = new JSZip();
    
    // 2. Filtrar solo las imágenes listas
    const readyImages = images.filter(i => i.status === 'done' && i.compressedUrl);
    
    if (readyImages.length === 0) {
        alert("No hay imágenes comprimidas para descargar.");
        return;
    }

    // Opcional: Aquí puedes activar algún indicador visual de "Generando ZIP..."

    try {
        // 3. Recorrer las imágenes y agregarlas al ZIP en memoria
        for (const item of readyImages) {
            // Obtenemos el archivo como un Blob (datos binarios)
            const response = await fetch(item.compressedUrl);
            const blob = await response.blob();
            
            // Generamos el nombre del archivo
            const fileName = 'compressed_' + item.name.replace(/\.[^.]+$/, '.jpg');
            
            // Agregamos el archivo al zip: zip.file("nombre_archivo.jpg", datos_binarios)
            zip.file(fileName, blob);
        }

        // 4. Generar el archivo ZIP final
        const zipBlob = await zip.generateAsync({ type: "blob" });

        // 5. Descargar el archivo ZIP usando un solo enlace oculto
        const downloadUrl = URL.createObjectURL(zipBlob);
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = 'imagenes_comprimidas.zip'; // Nombre del archivo contenedor
        document.body.appendChild(a); // Es buena práctica agregarlo al DOM un segundo
        a.click();
        
        // Limpieza de memoria
        document.body.removeChild(a);
        URL.revokeObjectURL(downloadUrl);

    } catch (error) {
        console.error("Error generando el archivo ZIP:", error);
        alert("Hubo un problema al crear el archivo comprimido.");
    }
}
/* function downloadAll() {

    const zip = new JSZip();

    images.filter(i => i.status === 'done' && i.compressedUrl).forEach(item => {
        const a = document.createElement('a');
        a.href = item.compressedUrl;
        a.download = 'compressed_' + item.name.replace(/\.[^.]+$/, '.jpg');
        a.click();
    });
} */

function clearAll() {
    images.forEach(item => {
        URL.revokeObjectURL(item.originalUrl);
        if (item.compressedUrl) URL.revokeObjectURL(item.compressedUrl);
    });
    images.length = 0;
    renderGrid();
}

// Events
dropZone.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', e => {
    if (e.target.files.length) addFiles(e.target.files);
    e.target.value = '';
});
dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('dragging'); dropTitle.textContent = 'Suelta las imagenes aqui'; });
dropZone.addEventListener('dragleave', e => { e.preventDefault(); dropZone.classList.remove('dragging'); dropTitle.textContent = 'Suelta imagenes aqui o haz clic para subir'; });
dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dropZone.classList.remove('dragging');
    dropTitle.textContent = 'Suelta imagenes aqui o haz clic para subir';
    if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
});

settingsToggle.addEventListener('click', () => {
    const open = settingsPanel.classList.toggle('open');
    chevronDown.style.display = open ? 'none' : 'inline';
    chevronUp.style.display = open ? 'inline' : 'none';
});

qualitySlider.addEventListener('input', e => {
    quality = Number(e.target.value) / 100;
    qualityValue.textContent = e.target.value + '%';
});

compressBtn.addEventListener('click', compressAll);
downloadAllBtn.addEventListener('click', downloadAll);
clearBtn.addEventListener('click', clearAll);
