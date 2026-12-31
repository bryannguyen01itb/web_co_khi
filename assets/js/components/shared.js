const componentDefinitions = [
  ['ui-button', 'button', 'ui-button'],
  ['ui-input', 'input', 'ui-input'],
  ['ui-search', 'input', 'ui-search', 'search'],
  ['ui-toggle', 'input', 'ui-toggle', 'checkbox'],
  ['ui-select', 'select', 'ui-select'],
  ['ui-textarea', 'textarea', 'ui-textarea'],
];

function createLightElementComponent(name, nativeTag, className, defaultType = '') {
  return class extends HTMLElement {
    connectedCallback() {
      this.renderNative();
    }

    renderNative() {
      if (!this.parentNode) return;

      const attributes = Object.fromEntries([...this.attributes].map(attribute => [attribute.name, attribute.value]));
      const native = createComponentElement(name, attributes);
      while (this.firstChild) native.append(this.firstChild);
      this.replaceWith(native);
    }
  };
}

export function createComponentElement(name, attributes = {}) {
  const definition = componentDefinitions.find(([componentName]) => componentName === name);
  if (!definition) throw new TypeError(`Unknown UI component: ${name}`);

  const [, nativeTag, className, defaultType = ''] = definition;
  const native = document.createElement(nativeTag);
  const explicitVariant = attributes.variant;
  for (const [attribute, value] of Object.entries(attributes)) {
    if (attribute !== 'variant' && value != null) native.setAttribute(attribute, String(value));
  }
  if (defaultType && !native.hasAttribute('type')) native.type = defaultType;

  native.classList.add('ui-component', className);
  native.dataset.uiComponent = name;

  if (name === 'ui-button') {
    const classes = new Set(native.classList);
    const variant = explicitVariant
      || (classes.has('red') ? 'danger' : classes.has('gray') ? 'secondary' : classes.has('btn') ? 'primary' : 'neutral');
    native.dataset.uiVariant = variant;
    const variantClasses = {
      primary: ['btn'],
      secondary: ['btn', 'gray'],
      danger: ['btn', 'red'],
      white: ['btn', 'white'],
    };
    variantClasses[variant]?.forEach(value => native.classList.add(value));
  }

  return native;
}

for (const [name, nativeTag, className, defaultType] of componentDefinitions) {
  if (!customElements.get(name)) {
    customElements.define(name, createLightElementComponent(name, nativeTag, className, defaultType));
  }
}

const componentSelector = componentDefinitions.map(([name]) => name).join(',');

export function upgradeLightDOM(root) {
  const candidates = [
    ...(root.matches?.(componentSelector) ? [root] : []),
    ...root.querySelectorAll(componentSelector),
  ];
  candidates.forEach(element => element.renderNative?.());
}
