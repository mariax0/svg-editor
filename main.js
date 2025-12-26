let svg = document.getElementById("draw-area");
let currentTool = null;
let startX = 0;
let startY = 0;
let isDrawing = false;
let previewElement = null;
let selectedElement = null;
let history = []; // Contine ultimele n actiuni

// Butoane
document
  .getElementById("btn-line")
  .addEventListener("click", () => (currentTool = "line"));
document
  .getElementById("btn-rect")
  .addEventListener("click", () => (currentTool = "rect"));
document
  .getElementById("btn-ellipse")
  .addEventListener("click", () => (currentTool = "ellipse"));
document
  .getElementById("btn-select")
  .addEventListener("click", () => (currentTool = "select"));

function startDraw(e) {
  if (!currentTool) return;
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
  }
}

function endDraw(e) {
  if (!isDrawing) return;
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
  }

  if (previewElement) {
    svg.removeChild(previewElement);
    previewElement = null;
  }
}

function selectElement(e) {
  if (selectedElement) {
    selectedElement.classList.remove("selected");
  }

  selectedElement = e.target;

  if (selectedElement === svg) {
    selectedElement = null;
    return;
  }

  selectedElement.classList.add("selected");

  document.getElementById("stroke-color").value =
    selectedElement.getAttribute("stroke");
  document.getElementById("stroke-width").value =
    selectedElement.getAttribute("stroke-width");
  document.getElementById("fill-color").value =
    selectedElement.getAttribute("fill");
}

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
}

// Diferentiere mousedown pentru selectie sau desen
function handleMouseDown(e) {
  if (currentTool === "select") {
    selectElement(e);
  } else {
    startDraw(e);
  }
}

function deleteSelected() {
  if (!selectedElement) return;

  history.push({
    type: "delete",
    element: selectedElement,
  });

  svg.removeChild(selectedElement);
  selectedElement = null;
}

function undo() {
  if (history.length === 0) return;

  let action = history.pop();

  if (action.type === "create") {
    svg.removeChild(action.element);

    if (selectedElement === action.element) {
      selectedElement = null;
    }
  } else if (action.type === "delete") {
    svg.appendChild(action.element);
  } else if (action.type === "modify") {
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
  }
}

// Listeneri desen
svg.addEventListener("mousedown", handleMouseDown);
svg.addEventListener("mousemove", previewDraw);
svg.addEventListener("mouseup", endDraw);

// Listener buton undo si shortcut CTRL + Z
document.getElementById("btn-undo").addEventListener("click", undo);
document.addEventListener("keydown", function (e) {
  if (e.ctrlKey && e.key === "z") {
    undo();
  }
});

// Listeners pentru schimbare culori si width ale elem selectat
document
  .getElementById("stroke-color")
  .addEventListener("change", applyChanges);
document
  .getElementById("stroke-width")
  .addEventListener("change", applyChanges);
document.getElementById("fill-color").addEventListener("change", applyChanges);

// Listener buton stergere elem selectat
document.getElementById("btn-delete").addEventListener("click", deleteSelected);
