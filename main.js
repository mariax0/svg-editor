let svg = document.getElementById("draw-area");
let currentTool = null;
let startX = 0;
let startY = 0;
let isDrawing = false;
let previewElement = null;
let selectedElement = null;
let history = []; // Contine ultimele n actiuni
let isDragging = false;
let dragStartX = 0;
let dragStartY = 0;
let originalPositions = {}; // Pozitiile initiale pentru mutare puncte
let pathPoints = [];
let pathHandles = [];
let selectedHandleIndex = -1; // Index handle selectat pentru editare
const STORAGE_KEY = "svg-editor-drawing"; // Pentru Web Storage API

// Dictionar pentru gestionare butoane
let toolButtons = {
  line: document.getElementById("btn-line"),
  rect: document.getElementById("btn-rect"),
  ellipse: document.getElementById("btn-ellipse"),
  select: document.getElementById("btn-select"),
  path: document.getElementById("btn-path"),
};

function setActiveTool(tool) {
  // Daca selectam un tool deja activ, il dezactivam
  if (currentTool === tool) {
    currentTool = null;
    toolButtons[tool].classList.remove("active");
    return;
  }

  currentTool = tool;
  Object.values(toolButtons).forEach((btn) => btn.classList.remove("active"));
  if (toolButtons[tool]) {
    toolButtons[tool].classList.add("active");
  }
}

toolButtons.line.addEventListener("click", () => setActiveTool("line"));
toolButtons.rect.addEventListener("click", () => setActiveTool("rect"));
toolButtons.ellipse.addEventListener("click", () => setActiveTool("ellipse"));
toolButtons.select.addEventListener("click", () => setActiveTool("select"));
toolButtons.path.addEventListener("click", () => setActiveTool("path"));

// FUNCTII DESEN
function startDraw(e) {
  if (!currentTool) return;

  if (currentTool === "path") {
    e.preventDefault(); // Evita selectia nedorita a elementelor din pagina la dublu click path
    if (pathPoints.length === 0) {
      // Incepe un nou path
      pathPoints.push({ x: e.offsetX, y: e.offsetY });
      previewElement = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "path"
      );
      previewElement.setAttribute("stroke", "#999");
      previewElement.setAttribute("stroke-width", "1");
      previewElement.setAttribute("stroke-dasharray", "5,5");
      previewElement.setAttribute("fill", "none");
      svg.appendChild(previewElement);
    } else {
      // Adauga punct la path existent
      pathPoints.push({ x: e.offsetX, y: e.offsetY });
      updatePathPreview();
    }
    return;
  }

  // Desen forma care nu e path
  isDrawing = true;
  startX = e.offsetX;
  startY = e.offsetY;

  previewElement = document.createElementNS(
    "http://www.w3.org/2000/svg",
    currentTool
  );

  previewElement.setAttribute("stroke", "#999");
  previewElement.setAttribute("stroke-width", "1");
  previewElement.setAttribute("stroke-dasharray", "5,5");
  previewElement.setAttribute("fill", "none");

  svg.appendChild(previewElement);
}

function previewDraw(e) {
  if (!isDrawing) return;
  let endX = e.offsetX;
  let endY = e.offsetY;

  if (currentTool === "line") {
    previewElement.setAttribute("x1", startX);
    previewElement.setAttribute("y1", startY);
    previewElement.setAttribute("x2", endX);
    previewElement.setAttribute("y2", endY);
  } else if (currentTool === "rect") {
    let width = Math.abs(endX - startX);
    let height = Math.abs(endY - startY);
    let x = Math.min(startX, endX);
    let y = Math.min(startY, endY);
    previewElement.setAttribute("x", x);
    previewElement.setAttribute("y", y);
    previewElement.setAttribute("width", width);
    previewElement.setAttribute("height", height);
  } else if (currentTool === "ellipse") {
    let rx = Math.abs(endX - startX) / 2;
    let ry = Math.abs(endY - startY) / 2;
    let cx = (startX + endX) / 2;
    let cy = (startY + endY) / 2;
    previewElement.setAttribute("cx", cx);
    previewElement.setAttribute("cy", cy);
    previewElement.setAttribute("rx", rx);
    previewElement.setAttribute("ry", ry);
  } else if (currentTool === "path") {
    updatePathPreview(e.offsetX, e.offsetY);
  }
}

function endDraw(e) {
  if (!isDrawing && currentTool !== "path") return;
  isDrawing = false;
  let endX = e.offsetX;
  let endY = e.offsetY;

  let strokeColor = document.getElementById("stroke-color").value;
  let strokeWidth = document.getElementById("stroke-width").value;
  let fillColor = document.getElementById("fill-color").value;

  let element;
  if (currentTool === "line") {
    element = document.createElementNS("http://www.w3.org/2000/svg", "line");
    element.setAttribute("x1", startX);
    element.setAttribute("y1", startY);
    element.setAttribute("x2", endX);
    element.setAttribute("y2", endY);
  } else if (currentTool === "rect") {
    let width = Math.abs(endX - startX);
    let height = Math.abs(endY - startY);
    let x = Math.min(startX, endX);
    let y = Math.min(startY, endY);
    element = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    element.setAttribute("x", x);
    element.setAttribute("y", y);
    element.setAttribute("width", width);
    element.setAttribute("height", height);
  } else if (currentTool === "ellipse") {
    let rx = Math.abs(endX - startX) / 2;
    let ry = Math.abs(endY - startY) / 2;
    let cx = (startX + endX) / 2;
    let cy = (startY + endY) / 2;
    element = document.createElementNS("http://www.w3.org/2000/svg", "ellipse");
    element.setAttribute("cx", cx);
    element.setAttribute("cy", cy);
    element.setAttribute("rx", rx);
    element.setAttribute("ry", ry);
  } else if (currentTool === "path") {
    if (pathPoints.length < 2) return;
    element = document.createElementNS("http://www.w3.org/2000/svg", "path");
    element.setAttribute("d", getPathD(pathPoints));
    element.points = pathPoints.slice(); // Salvare puncte pentru editare ulterioara
    pathPoints = []; // Reset
  }

  if (element) {
    element.setAttribute("stroke", strokeColor);
    element.setAttribute("stroke-width", strokeWidth);
    element.setAttribute("fill", fillColor);

    svg.appendChild(element);

    history.push({
      type: "create",
      element: element,
    });
    autoSave();
  }

  if (previewElement) {
    svg.removeChild(previewElement);
    previewElement = null;
  }
}

// FUNCTII SPECIFICE PATH
// Generare atribut "d" al unui path
function getPathD(points) {
  if (points.length === 0) return "";
  // Move to
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    // Line to
    d += ` L ${points[i].x} ${points[i].y}`;
  }
  return d;
}

function updatePathPreview(tempX, tempY) {
  let points = pathPoints.slice(); // Copie pathPoints
  if (tempX !== undefined && tempY !== undefined) {
    points.push({ x: tempX, y: tempY });
  }
  previewElement.setAttribute("d", getPathD(points));
}

// Gestionare handle-uri ale unui path
function removePathHandles() {
  pathHandles.forEach((handle) => svg.removeChild(handle));
  pathHandles = [];
}

function showPathHandles() {
  removePathHandles(); // Stergere handles existente inainte de adaugarea celor noi
  if (
    selectedElement &&
    selectedElement.tagName === "path" &&
    selectedElement.points
  ) {
    selectedElement.points.forEach((point, index) => {
      let handle = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "circle"
      );
      handle.setAttribute("cx", point.x);
      handle.setAttribute("cy", point.y);
      handle.setAttribute("r", 5);
      handle.setAttribute("fill", "blue");
      handle.setAttribute("data-index", index);
      handle.classList.add("handle");
      svg.appendChild(handle);
      pathHandles.push(handle);
    });
  }
}

// FUNCTII BUTOANE SIDE TOOLBAR
// Selectia unui element
function selectElement(e) {
  let clicked = e.target;

  // Verificare daca se da click pe un handle dintr-un path selectat
  if (
    clicked.classList.contains("handle") &&
    selectedElement &&
    selectedElement.tagName === "path"
  ) {
    selectedHandleIndex = parseInt(clicked.getAttribute("data-index")); // Se pastreaza index-ul handle-ului selectat
    return; // Oprire executie, elementul selectat ramane path-ul
  }

  // Deselectare element anterior
  if (selectedElement) {
    selectedElement.classList.remove("selected");
    removePathHandles();
  }
  selectedHandleIndex = -1;

  if (clicked === svg) {
    selectedElement = null;
    return;
  }

  selectedElement = clicked;

  selectedElement.classList.add("selected");

  document.getElementById("stroke-color").value =
    selectedElement.getAttribute("stroke");
  document.getElementById("stroke-width").value =
    selectedElement.getAttribute("stroke-width");
  document.getElementById("fill-color").value =
    selectedElement.getAttribute("fill");

  if (selectedElement.tagName === "path") {
    showPathHandles();
  }
}

// Modificare element selectat
function applyChanges() {
  if (!selectedElement) return;

  // Salvare stare inainte de modificare
  let oldAttrs = {
    stroke: selectedElement.getAttribute("stroke"),
    strokeWidth: selectedElement.getAttribute("stroke-width"),
    fill: selectedElement.getAttribute("fill"),
  };

  selectedElement.setAttribute(
    "stroke",
    document.getElementById("stroke-color").value
  );
  selectedElement.setAttribute(
    "stroke-width",
    document.getElementById("stroke-width").value
  );
  selectedElement.setAttribute(
    "fill",
    document.getElementById("fill-color").value
  );

  history.push({
    type: "modify",
    element: selectedElement,
    oldAttrs: oldAttrs,
  });
  autoSave();
}

// Stergere element selectat
function deleteSelected() {
  if (!selectedElement) return;

  history.push({
    type: "delete",
    element: selectedElement,
  });

  if (selectedElement.tagName === "path") {
    removePathHandles();
  }

  selectedElement.classList.remove("selected");
  svg.removeChild(selectedElement);
  selectedElement = null;
  autoSave();
}

// Anularea ultimelor n actiuni
function undo() {
  if (history.length === 0) return;

  let action = history.pop();

  if (action.type === "create") {
    // Stergem elementul si handle-urile sale
    if (selectedElement === action.element) {
      removePathHandles();
      selectedElement.classList.remove("selected");
      selectedElement = null;
    }
    svg.removeChild(action.element);
  } else if (action.type === "delete") {
    // Restauram elementul
    svg.appendChild(action.element);
  } else if (action.type === "modify") {
    // Revenim la atributele anterioare
    let elem = action.element;
    elem.setAttribute("stroke", action.oldAttrs.stroke);
    elem.setAttribute("stroke-width", action.oldAttrs.strokeWidth);
    elem.setAttribute("fill", action.oldAttrs.fill);

    // Daca elementul era selectat, actualizam si inputurile
    if (selectedElement === elem) {
      document.getElementById("stroke-color").value = action.oldAttrs.stroke;
      document.getElementById("stroke-width").value =
        action.oldAttrs.strokeWidth;
      document.getElementById("fill-color").value = action.oldAttrs.fill;
    }
  } else if (action.type === "move") {
    let elem = action.element;

    if (elem.tagName === "path" && elem.points) {
      // Diferentiere mutare a unui singur handle sau a intregului path
      if (action.oldPositions.index !== undefined) {
        let idx = action.oldPositions.index; // Index handle selectat
        elem.points[idx].x = action.oldPositions.x;
        elem.points[idx].y = action.oldPositions.y;
      } else {
        elem.points.forEach((p, i) => {
          p.x = action.oldPositions[i].x;
          p.y = action.oldPositions[i].y;
        });
      }
      elem.setAttribute("d", getPathD(elem.points));

      // Update handle-uri
      if (selectedElement === elem) {
        showPathHandles();
      }
    } else {
      // Pentru elemente non-path
      for (let key in action.oldPositions) {
        elem.setAttribute(key, action.oldPositions[key]);
      }
    }
  }
  autoSave();
}

// Curatare SVG
function clearDrawing() {
  // Eliminare selectie
  if (selectedElement) {
    selectedElement.classList.remove("selected");
    removePathHandles();
    selectedElement = null;
  }

  // Elimiare elemente
  while (svg.firstChild) {
    svg.removeChild(svg.firstChild);
  }

  // Resetare istoric si storage
  history = [];
  localStorage.removeItem(STORAGE_KEY);
}

// HANDLERE
// Diferentiere mouse down pentru mutare element selectat sau desen
function handleMouseDown(e) {
  if (currentTool === "select") {
    selectElement(e);
    if (selectedElement) {
      isDragging = true;
      dragStartX = e.offsetX;
      dragStartY = e.offsetY;
      // Salvare pozitii initiale in functie de tip
      if (selectedElement.tagName === "line") {
        originalPositions = {
          x1: parseFloat(selectedElement.getAttribute("x1")),
          y1: parseFloat(selectedElement.getAttribute("y1")),
          x2: parseFloat(selectedElement.getAttribute("x2")),
          y2: parseFloat(selectedElement.getAttribute("y2")),
        };
      } else if (selectedElement.tagName === "rect") {
        originalPositions = {
          x: parseFloat(selectedElement.getAttribute("x")),
          y: parseFloat(selectedElement.getAttribute("y")),
        };
      } else if (selectedElement.tagName === "ellipse") {
        originalPositions = {
          cx: parseFloat(selectedElement.getAttribute("cx")),
          cy: parseFloat(selectedElement.getAttribute("cy")),
        };
      } else if (selectedElement.tagName === "path") {
        if (selectedHandleIndex >= 0) {
          // Editare punct specific
          originalPositions = {
            index: selectedHandleIndex,
            x: selectedElement.points[selectedHandleIndex].x,
            y: selectedElement.points[selectedHandleIndex].y,
          };
        } else {
          // Mutare intreg path
          originalPositions = selectedElement.points.map((p) => ({
            x: p.x,
            y: p.y,
          }));
        }
      }
    }
  } else {
    startDraw(e);
  }
}

// Diferentiere mouse move pentru mutare elem sau preview desen
function handleMouseMove(e) {
  if (isDrawing) {
    previewDraw(e);
  } else if (isDragging && selectedElement) {
    let dx = e.offsetX - dragStartX;
    let dy = e.offsetY - dragStartY;
    // Actualizeaza pozitia in functie de tip
    if (selectedElement.tagName === "line") {
      selectedElement.setAttribute("x1", originalPositions.x1 + dx);
      selectedElement.setAttribute("y1", originalPositions.y1 + dy);
      selectedElement.setAttribute("x2", originalPositions.x2 + dx);
      selectedElement.setAttribute("y2", originalPositions.y2 + dy);
    } else if (selectedElement.tagName === "rect") {
      selectedElement.setAttribute("x", originalPositions.x + dx);
      selectedElement.setAttribute("y", originalPositions.y + dy);
    } else if (selectedElement.tagName === "ellipse") {
      selectedElement.setAttribute("cx", originalPositions.cx + dx);
      selectedElement.setAttribute("cy", originalPositions.cy + dy);
    } else if (selectedElement.tagName === "path") {
      if (selectedHandleIndex >= 0) {
        // Mutare punct specific
        let point = selectedElement.points[selectedHandleIndex];
        point.x = originalPositions.x + dx;
        point.y = originalPositions.y + dy;

        selectedElement.setAttribute("d", getPathD(selectedElement.points));
        pathHandles[selectedHandleIndex].setAttribute("cx", point.x);
        pathHandles[selectedHandleIndex].setAttribute("cy", point.y);
      } else {
        // Mutare intreg path
        selectedElement.points.forEach((p, i) => {
          p.x = originalPositions[i].x + dx;
          p.y = originalPositions[i].y + dy;
          if (pathHandles[i]) {
            pathHandles[i].setAttribute("cx", p.x);
            pathHandles[i].setAttribute("cy", p.y);
          }
        });
        selectedElement.setAttribute("d", getPathD(selectedElement.points));
      }
    }
  } else if (currentTool === "path" && pathPoints.length > 0) {
    updatePathPreview(e.offsetX, e.offsetY);
  }
}

// Diferentiere mouse up pentru finalizare mutare elem sau desen
function handleMouseUp(e) {
  if (isDrawing) {
    endDraw(e);
  } else if (isDragging) {
    isDragging = false;
    if (selectedElement) {
      history.push({
        type: "move",
        element: selectedElement,
        oldPositions: originalPositions,
      });
      autoSave();
    }
    originalPositions = {};
  }
}

// Finalizare path
function handleDoubleClick(e) {
  if (currentTool === "path" && pathPoints.length > 1) {
    // Eliminare punct in plus adaugat de double-click
    pathPoints.pop();
    endDraw(e);
  }
}
// LISTENERS
svg.addEventListener("mousedown", handleMouseDown);
svg.addEventListener("mousemove", handleMouseMove);
svg.addEventListener("mouseup", handleMouseUp);
svg.addEventListener("dblclick", handleDoubleClick);

// Buton clear
document.getElementById("btn-clear").addEventListener("click", clearDrawing);

// Buton undo si shortcut CTRL + Z
document.getElementById("btn-undo").addEventListener("click", undo);
document.addEventListener("keydown", function (e) {
  if (e.ctrlKey && e.key === "z") {
    undo();
  }
});

// Buton stergere elem selectat
document.getElementById("btn-delete").addEventListener("click", deleteSelected);

// Modificare culoare, width, fill ale elem selectat
document
  .getElementById("stroke-color")
  .addEventListener("change", applyChanges);
document
  .getElementById("stroke-width")
  .addEventListener("change", applyChanges);
document.getElementById("fill-color").addEventListener("change", applyChanges);

// EXPORT IMAGINE
function saveAsPNG() {
  // Clonare SVG pentru a evita modificarea originalului
  let svgClone = svg.cloneNode(true);

  // Curatare elemente inainte de export
  svgClone.querySelectorAll(".selected").forEach((el) => {
    el.classList.remove("selected");
  });
  svgClone.querySelectorAll(".handle").forEach((el) => el.remove());

  // Dimensiuni SVG
  let width = svg.getAttribute("width") || svg.clientWidth;
  let height = svg.getAttribute("height") || svg.clientHeight;

  // Adaugare atribut xmlns apentru serializare
  svgClone.setAttribute("xmlns", "http://www.w3.org/2000/svg");

  // Serializare SVG to string
  let svgData = new XMLSerializer().serializeToString(svgClone);

  // Creare Blob din SVG data
  let svgBlob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
  let url = URL.createObjectURL(svgBlob);

  // Creare imagine si desenare in canvas
  let img = new Image();
  img.onload = function () {
    let canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    let ctx = canvas.getContext("2d");

    // Fundal alb
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    // Desen imagine
    ctx.drawImage(img, 0, 0);

    // Curatare URL obiect
    URL.revokeObjectURL(url);

    // Link salvare
    let link = document.createElement("a");
    link.download = "drawing.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  };
  img.src = url;
}

// Listener buton PNG
document.getElementById("btn-png").addEventListener("click", saveAsPNG);

function saveAsSVG() {
  let svgClone = svg.cloneNode(true);

  svgClone.querySelectorAll(".selected").forEach((el) => {
    el.classList.remove("selected");
  });
  svgClone.querySelectorAll(".handle").forEach((el) => el.remove());

  svgClone.setAttribute("xmlns", "http://www.w3.org/2000/svg");

  let svgData = new XMLSerializer().serializeToString(svgClone);

  let blob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
  let url = URL.createObjectURL(blob);

  let link = document.createElement("a");
  link.download = "drawing.svg";
  link.href = url;
  link.click();

  URL.revokeObjectURL(url);
}

// Listener buton SVG
document.getElementById("btn-svg").addEventListener("click", saveAsSVG);

// SALVARE AUTOMATA
function autoSave() {
  // Salvare puncte ca atribut data-points pentru serializare
  svg.querySelectorAll("path").forEach((path) => {
    if (path.points) {
      path.setAttribute("data-points", JSON.stringify(path.points));
    }
  });

  // Clonare si curatare
  let svgClone = svg.cloneNode(true);
  svgClone
    .querySelectorAll(".selected")
    .forEach((el) => el.classList.remove("selected"));
  svgClone.querySelectorAll(".handle").forEach((el) => el.remove());

  let svgData = new XMLSerializer().serializeToString(svgClone);
  localStorage.setItem(STORAGE_KEY, svgData);
}

// PRELUARE DATE SALVATE
function loadFromStorage() {
  let savedData = localStorage.getItem(STORAGE_KEY);
  if (!savedData) return;

  // Parsare SVG salvat
  let parser = new DOMParser();
  let doc = parser.parseFromString(savedData, "image/svg+xml");
  let savedSvg = doc.documentElement;

  // Import fiecare element
  Array.from(savedSvg.children).forEach((child) => {
    let imported = document.importNode(child, true);

    // Restaurare path points din data attribute
    if (imported.tagName === "path" && imported.hasAttribute("data-points")) {
      imported.points = JSON.parse(imported.getAttribute("data-points"));
    }

    svg.appendChild(imported);
  });
}

// Incarcare desen salvat la page load
loadFromStorage();
