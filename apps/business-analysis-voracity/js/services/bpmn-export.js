/**
 * Exporte une recette en XML BPMN 2.0, schéma compris (BPMN DI).
 *
 * Deux variantes :
 * - « standard » : uniquement la norme BPMN 2.0 de l'OMG, processus descriptif ;
 * - « camunda » : la même recette avec des couleurs et ce que demande Camunda 8
 *   pour l'exécuter. Ces ajouts sont hors norme, dans leurs propres espaces de noms.
 */
import { layoutRecipe } from '../models/layout.js';
import { displayLabel, stepNumbers } from '../models/recipe.js';

/**
 * Couleurs inscrites dans le fichier Camunda. Elles sont écrites ici car un fichier
 * exporté ne peut pas lire tokens.css, et doit être le même en thème clair et sombre.
 */
const COLORS = {
  start: ['#e3f3ea', '#1c7a50'],
  end: ['#e3f3ea', '#1c7a50'],
  task: ['#e4ecf8', '#2d5fb3'],
  timer: ['#fbf0dc', '#96600a'],
  decision: ['#f1e8f8', '#7a46a8'],
  merge: ['#f1e8f8', '#7a46a8'],
  parallel: ['#f1e8f8', '#7a46a8'],
  supply: ['#fae7ef', '#b03a6c'],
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
 * @param {Record<string, string>} laneNames
 * @param {'standard'|'camunda'} variant
 * @returns {string}
 */
export function exportBpmn(recipe, laneNames, variant) {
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
    tag('bpmn:collaboration', { id: 'Collaboration' }, tag('bpmn:participant', { id: 'Participant', name: recipe.title, processRef: processId })),
    processXml(recipe, laneNames, layout, processId, camunda),
    diagramXml(recipe, layout, camunda),
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n${content}\n`;
}

function processXml(recipe, laneNames, layout, processId, camunda) {
  const numbers = stepNumbers(recipe);
  return tag(
    'bpmn:process',
    { id: processId, name: recipe.title, isExecutable: camunda },
    tag('bpmn:documentation', {}, text(recipe.summary)),
    tag(
      'bpmn:laneSet',
      { id: 'LaneSet' },
      layout.lanes.map((lane) =>
        tag(
          'bpmn:lane',
          { id: `Lane_${lane.id}`, name: laneNames[lane.id] },
          recipe.nodes.filter((node) => node.lane === lane.id).map(({ id }) => tag('bpmn:flowNodeRef', {}, nodeId(id))),
        ),
      ),
    ),
    recipe.nodes.map((node) => nodeXml(recipe, node, displayLabel(node, numbers), layout, camunda)),
    [...layout.supplies].map(([id, supply]) => [
      tag('bpmn:dataObject', { id: `Data_${id}` }),
      tag('bpmn:dataObjectReference', { id: `Supply_${id}`, name: supply.text, dataObjectRef: `Data_${id}` }),
    ]),
    recipe.flows.map((flow) => flowXml(recipe, flow, camunda)),
  );
}

function nodeXml(recipe, node, name, layout, camunda) {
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
    case 'merge':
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
    case 'timer':
      return tag(
        'bpmn:intermediateCatchEvent',
        attributes,
        common,
        tag(
          'bpmn:timerEventDefinition',
          { id: `Timer_${node.id}` },
          tag('bpmn:timeDuration', { 'xsi:type': 'bpmn:tFormalExpression' }, `PT${node.minutes}M`),
        ),
      );
    default:
      // Une étape est faite à la main. Camunda 8 ne présente à l'utilisateur que les « userTask ».
      return tag(
        camunda ? 'bpmn:userTask' : 'bpmn:manualTask',
        attributes,
        common,
        layout.supplies.has(node.id) && supplyInput(node.id, camunda),
      );
  }
}

/** Relie les ingrédients à l'étape. Camunda Modeler attend une « property » là où la norme prévoit un dataInput. */
function supplyInput(id, camunda) {
  const target = `Input_${id}`;
  const association = tag(
    'bpmn:dataInputAssociation',
    { id: `Association_${id}` },
    tag('bpmn:sourceRef', {}, `Supply_${id}`),
    tag('bpmn:targetRef', {}, target),
  );
  if (camunda) return [tag('bpmn:property', { id: target, name: '__targetRef_placeholder' }), association];
  return [
    tag(
      'bpmn:ioSpecification',
      { id: `Specification_${id}` },
      tag('bpmn:dataInput', { id: target }),
      tag('bpmn:inputSet', { id: `InputSet_${id}` }, tag('bpmn:dataInputRefs', {}, target)),
      tag('bpmn:outputSet', { id: `OutputSet_${id}` }),
    ),
    association,
  ];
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
  const column = ({ to }) => recipe.nodes.find(({ id }) => id === to).column;
  return recipe.flows.filter(({ from }) => from === decision.id).reduce((best, flow) => (column(flow) > column(best) ? flow : best));
}

/** Variable Camunda qui porte la réponse ; un tiret y serait lu comme une soustraction. */
function answerVariable(id) {
  return `reponse_${id.replaceAll('-', '_')}`;
}

function diagramXml(recipe, layout, camunda) {
  const color = (type, isEdge = false) => {
    if (!camunda) return {};
    const [fill, stroke] = COLORS[type];
    return {
      'bioc:stroke': stroke,
      'color:border-color': stroke,
      ...(!isEdge && { 'bioc:fill': fill, 'color:background-color': fill }),
    };
  };
  const shape = (element, box, attributes, label) =>
    tag('bpmndi:BPMNShape', { id: `${element}_di`, bpmnElement: element, ...attributes }, bounds(box), label && labelXml(label));
  const edge = (element, points, attributes, label) =>
    tag('bpmndi:BPMNEdge', { id: `${element}_di`, bpmnElement: element, ...attributes }, points.map(({ x, y }) => tag('di:waypoint', { x, y })), label && labelXml(label));

  return tag(
    'bpmndi:BPMNDiagram',
    { id: 'Diagram' },
    tag(
      'bpmndi:BPMNPlane',
      { id: 'Plane', bpmnElement: 'Collaboration' },
      shape('Participant', { x: 0, y: 0, width: layout.width, height: layout.height }, { isHorizontal: true }),
      layout.lanes.map((lane) => shape(`Lane_${lane.id}`, lane, { isHorizontal: true })),
      recipe.nodes.map((node) =>
        shape(
          nodeId(node.id),
          layout.shapes.get(node.id),
          { ...(['decision', 'merge'].includes(node.type) && { isMarkerVisible: true }), ...color(node.type) },
          layout.labels.get(node.id),
        ),
      ),
      [...layout.supplies].map(([id, { icon, label }]) => shape(`Supply_${id}`, icon, color('supply'), label)),
      recipe.flows.map(({ id }) => edge(flowId(id), layout.edges.get(id).points, {}, layout.edges.get(id).label)),
      [...layout.supplies].map(([id, { link }]) => edge(`Association_${id}`, link, color('supply', true))),
    ),
  );
}

const nodeId = (id) => `Node_${id}`;
const flowId = (id) => `Flow_${id}`;
const direction = (outgoing) => (outgoing.length > 1 ? 'Diverging' : 'Converging');
const bounds = ({ x, y, width, height }) => tag('dc:Bounds', { x, y, width: round(width), height });
const labelXml = ({ box }) => tag('bpmndi:BPMNLabel', {}, bounds(box));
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
