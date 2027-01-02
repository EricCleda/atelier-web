/**
 * Exporte une recette en XML BPMN 2.0, schéma compris (BPMN DI).
 *
 * Deux variantes :
 * - « standard » : uniquement la norme BPMN 2.0 de l'OMG, processus descriptif ;
 * - « camunda » : la même recette avec des couleurs et ce que demande Camunda 8
 *   pour l'exécuter. Ces ajouts sont hors norme, dans leurs propres espaces de noms.
 */
import { layoutRecipe } from '../models/layout.js';
import { stepNumbers, supplyLines } from '../models/recipe.js';

/**
 * Couleurs inscrites dans le fichier Camunda. Elles sont écrites ici car un fichier
 * exporté ne peut pas lire tokens.css, et doit être le même en thème clair et sombre.
 */
const COLORS = {
  start: ['#dff0e1', '#2a7d39'],
  prepare: ['#dff0e1', '#2a7d39'],
  mix: ['#dce8f6', '#1d63b3'],
  cook: ['#f9e2dc', '#c8401a'],
  rest: ['#e8e2f5', '#6c46b8'],
  assemble: ['#f3ecd0', '#8d6d00'],
  decision: ['#ffffff', '#a8194a'],
  parallel: ['#ffffff', '#a8194a'],
  end: ['#f9e2dc', '#c8401a'],
};

const STANDARD_NAMESPACES = {
  'xmlns:bpmn': 'http://www.omg.org/spec/BPMN/20100524/MODEL',
  'xmlns:bpmndi': 'http://www.omg.org/spec/BPMN/20100524/DI',
  'xmlns:dc': 'http://www.omg.org/spec/DD/20100524/DC',
  'xmlns:di': 'http://www.omg.org/spec/DD/20100524/DI',
  'xmlns:xsi': 'http://www.w3.org/2001/XMLSchema-instance',
};
const CAMUNDA_NAMESPACES = {
  'xmlns:zeebe': 'http://camunda.org/schema/zeebe/1.0',
  'xmlns:modeler': 'http://camunda.org/schema/modeler/1.0',
  'xmlns:bioc': 'http://bpmn.io/schema/bpmn/biocolor/1.0',
  'xmlns:color': 'http://www.omg.org/spec/BPMN/non-normative/color/1.0',
};

/**
 * @param {import('../models/recipe.js').Recipe} recipe
 * @param {'standard'|'camunda'} variant
 * @returns {string}
 */
export function exportBpmn(recipe, variant) {
  const camunda = variant === 'camunda';
  const layout = layoutRecipe(recipe);
  const processId = `Process_${recipe.id}`;
  const content = tag(
    'bpmn:definitions',
    {
      ...STANDARD_NAMESPACES,
      ...(camunda && CAMUNDA_NAMESPACES),
      id: `Definitions_${recipe.id}`,
      name: recipe.title,
      targetNamespace: 'urn:business-analysis-voracity',
      exporter: 'Business Analysis Voracity',
      exporterVersion: '1.0',
      ...(camunda && { 'modeler:executionPlatform': 'Camunda Cloud', 'modeler:executionPlatformVersion': '8.6.0' }),
    },
    processXml(recipe, layout, processId, camunda),
    diagramXml(recipe, layout, processId, camunda),
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n${content}\n`;
}

/** Le cuisinier est le seul acteur : ni participant ni couloir, le processus se suffit. */
function processXml(recipe, layout, processId, camunda) {
  const numbers = stepNumbers(recipe);
  return tag(
    'bpmn:process',
    { id: processId, name: recipe.title, isExecutable: camunda },
    tag('bpmn:documentation', {}, text(recipe.summary)),
    recipe.nodes.map((node) => nodeXml(recipe, node, nodeName(node, numbers), camunda)),
    recipe.flows.map((flow) => flowXml(recipe, flow, camunda)),
    // Les ingrédients sont des annotations : c'est leur forme à l'écran, et elles acceptent plusieurs lignes.
    recipe.nodes.filter(({ id }) => layout.supplies.has(id)).map((node) => [
      tag('bpmn:textAnnotation', { id: `Supply_${node.id}` }, tag('bpmn:text', {}, text(supplyText(recipe, node)))),
      tag('bpmn:association', { id: `Association_${node.id}`, sourceRef: nodeId(node.id), targetRef: `Supply_${node.id}` }),
    ]),
  );
}

/** Libellé complet : « 2. Dorer les pommes », puis la précision à la ligne. */
function nodeName(node, numbers) {
  if (node.type !== 'task') return node.label;
  return [`${numbers.get(node.id)}. ${node.label}`, node.note].filter(Boolean).join('\n');
}

function supplyText(recipe, node) {
  return supplyLines(recipe, node).map((segments) => segments.map(({ text: part }) => part).join('')).join('\n');
}

function nodeXml(recipe, node, name, camunda) {
  const outgoing = recipe.flows.filter(({ from }) => from === node.id);
  const common = [
    node.details && tag('bpmn:documentation', {}, text(node.details)),
    camunda && node.type === 'task' && tag('bpmn:extensionElements', {}, tag('zeebe:userTask', {})),
    recipe.flows.filter(({ to }) => to === node.id).map(({ id }) => tag('bpmn:incoming', {}, flowId(id))),
    outgoing.map(({ id }) => tag('bpmn:outgoing', {}, flowId(id))),
  ];
  const attributes = { id: nodeId(node.id), name: name || undefined };
  switch (node.type) {
    case 'start':
      return tag('bpmn:startEvent', attributes, common);
    case 'end':
      return tag('bpmn:endEvent', attributes, common);
    case 'parallel':
      return tag('bpmn:parallelGateway', { ...attributes, gatewayDirection: direction(outgoing) }, common);
    case 'decision':
      return tag(
        'bpmn:exclusiveGateway',
        {
          ...attributes,
          gatewayDirection: direction(outgoing),
          ...(camunda && node.type === 'decision' && { default: flowId(defaultFlow(recipe, node).id) }),
        },
        common,
      );
    default:
      // Une étape est faite à la main. Camunda 8 ne présente à l'utilisateur que les « userTask ».
      return tag(camunda ? 'bpmn:userTask' : 'bpmn:manualTask', attributes, common);
  }
}

function flowXml(recipe, flow, camunda) {
  const source = recipe.nodes.find(({ id }) => id === flow.from);
  const conditional = camunda && source.type === 'decision' && defaultFlow(recipe, source) !== flow;
  return tag(
    'bpmn:sequenceFlow',
    { id: flowId(flow.id), name: flow.label, sourceRef: nodeId(flow.from), targetRef: nodeId(flow.to) },
    conditional &&
      tag('bpmn:conditionExpression', { 'xsi:type': 'bpmn:tFormalExpression' }, text(`=${answerVariable(source.id)} = "${flow.id}"`)),
  );
}

/** Réponse suivie sans indication : celle qui avance, pour qu'une boucle finisse toujours. */
function defaultFlow(recipe, decision) {
  const rank = ({ to }) => recipe.nodes.findIndex(({ id }) => id === to);
  return recipe.flows.filter(({ from }) => from === decision.id).reduce((best, flow) => (rank(flow) > rank(best) ? flow : best));
}

/** Variable Camunda qui porte la réponse ; un tiret y serait lu comme une soustraction. */
function answerVariable(id) {
  return `reponse_${id.replaceAll('-', '_')}`;
}

function diagramXml(recipe, layout, processId, camunda) {
  const color = (kind, isLine = false) => {
    if (!camunda) return {};
    const [fill, stroke] = COLORS[kind];
    return {
      'bioc:stroke': stroke,
      'color:border-color': stroke,
      ...(!isLine && { 'bioc:fill': fill, 'color:background-color': fill }),
    };
  };
  const shape = (element, box, attributes, label) =>
    tag('bpmndi:BPMNShape', { id: `${element}_di`, bpmnElement: element, ...attributes }, bounds(box), label && labelXml(label));
  const edge = (element, points, attributes, label) =>
    tag(
      'bpmndi:BPMNEdge',
      { id: `${element}_di`, bpmnElement: element, ...attributes },
      points.map(({ x, y }) => tag('di:waypoint', { x: round(x), y: round(y) })),
      label && labelXml(label),
    );
  const supplied = recipe.nodes.filter(({ id }) => layout.supplies.has(id));

  return tag(
    'bpmndi:BPMNDiagram',
    { id: 'Diagram' },
    tag(
      'bpmndi:BPMNPlane',
      { id: 'Plane', bpmnElement: processId },
      recipe.nodes.map((node) =>
        shape(
          nodeId(node.id),
          layout.shapes.get(node.id),
          { ...(node.type === 'decision' && { isMarkerVisible: true }), ...color(node.activity ?? node.type) },
          layout.texts.get(node.id)?.box,
        ),
      ),
      supplied.map(({ id, activity }) => shape(`Supply_${id}`, annotationBox(layout.supplies.get(id).box), color(activity, true))),
      recipe.flows.map(({ id }) => edge(flowId(id), layout.edges.get(id).points, {}, layout.edges.get(id).label?.box)),
      supplied.map(({ id, activity }) => edge(`Association_${id}`, layout.supplies.get(id).link, color(activity, true))),
    ),
  );
}

/** Les éditeurs BPMN ajoutent leurs propres marges autour du texte d'une annotation. */
function annotationBox({ x, y, width, height }) {
  return { x, y, width: width + 16, height: height + 6 };
}

const nodeId = (id) => `Node_${id}`;
const flowId = (id) => `Flow_${id}`;
const direction = (outgoing) => (outgoing.length > 1 ? 'Diverging' : 'Converging');
const bounds = ({ x, y, width, height }) => tag('dc:Bounds', { x: round(x), y: round(y), width: round(width), height: round(height) });
const labelXml = (box) => tag('bpmndi:BPMNLabel', {}, bounds(box));
const round = (value) => Math.round(value * 10) / 10;

/** Crée un élément XML. Les enfants sont du XML déjà formé : passer les textes par text(). */
function tag(name, attributes, ...children) {
  const list = Object.entries(attributes)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => ` ${key}="${text(String(value))}"`)
    .join('');
  const content = children.flat(Infinity).filter(Boolean);
  if (content.length === 0) return `<${name}${list} />`;
  // Un texte seul reste sur la ligne de sa balise : des retours à la ligne en feraient partie.
  if (content.every((child) => !child.startsWith('<'))) return `<${name}${list}>${content.join('')}</${name}>`;
  return `<${name}${list}>\n${content.join('\n').replace(/^/gm, '  ')}\n</${name}>`;
}

function text(value) {
  return value
    // Ces caractères de contrôle sont interdits en XML, même échappés.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll('\n', '&#10;');
}
