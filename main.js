const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const fs = require('fs');
const path = require('path');

let mainWindow;
const dataDir = app.getPath('userData');
const dataFile = path.join(dataDir, 'stives-data.json');

function ensureDataDir() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
}

function readStore() {
  ensureDataDir();
  if (!fs.existsSync(dataFile)) return null;
  try {
    return JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  } catch (error) {
    console.error('No se pudo leer la base de datos local:', error);
    return null;
  }
}

function writeStore(store) {
  ensureDataDir();
  fs.writeFileSync(dataFile, JSON.stringify(store, null, 2), 'utf8');
  return true;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 720,
    backgroundColor: '#091124',
    title: "STIVE'S Creative Studio",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile('index.html');
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('store:get', () => readStore());
ipcMain.handle('store:set', (_event, store) => writeStore(store));

ipcMain.handle('store:backup', async (_event, store) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Guardar respaldo',
    defaultPath: `stives-backup-${new Date().toISOString().slice(0, 10)}.json`,
    filters: [{ name: 'JSON', extensions: ['json'] }]
  });
  if (result.canceled) return false;
  fs.writeFileSync(result.filePath, JSON.stringify(store, null, 2), 'utf8');
  return true;
});

ipcMain.handle('store:restore', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Restaurar respaldo',
    filters: [{ name: 'JSON', extensions: ['json'] }],
    properties: ['openFile']
  });
  if (result.canceled) return null;
  return JSON.parse(fs.readFileSync(result.filePaths[0], 'utf8'));
});

ipcMain.handle('export:csv', async (_event, { name, csv }) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Exportar CSV',
    defaultPath: name,
    filters: [{ name: 'CSV', extensions: ['csv'] }]
  });
  if (result.canceled) return false;
  fs.writeFileSync(result.filePath, '\ufeff' + csv, 'utf8');
  shell.openPath(result.filePath);
  return true;
});

ipcMain.handle('export:pdf', async (_event, { name = 'comprobante-stives.pdf' } = {}) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Guardar comprobante en PDF',
    defaultPath: name,
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  });
  if (result.canceled) return false;

  const pdfData = await mainWindow.webContents.printToPDF({
    printBackground: true,
    pageSize: 'Letter'
  });
  fs.writeFileSync(result.filePath, pdfData);
  shell.openPath(result.filePath);
  return true;
});