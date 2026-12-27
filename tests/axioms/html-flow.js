// What may reach the HTML (axiom A18): a static analysis of the whole app, without running it.
//
// The question asked of an expression is "can its text hold something the user, or a file, wrote,
// without going through esc()?". The answer follows the values backwards: constants and numbers are
// safe; a variable is safe if everything written to it is; a function call, if everything the
// function returns is; a parameter, if it is at every call; a property `x.p`, if every `p` written
// anywhere in the app is (the objects that hold imported data are rebuilt field by field by
// sanitize.js, so their fields are written there too). Anything unknown is unsafe.
//
// Answers that depend on each other (recursive functions) start as "safe", and the analysis is run
// again until nothing changes.
import { MODULES, textOf, where } from './code.js';

/** Array and string methods whose result holds only what their object (and arguments) held. */
const THROUGH = new Set(
  (
    'slice filter reverse sort concat trim trimEnd toUpperCase toLowerCase padStart padEnd replace replaceAll ' +
    'split flat at find findLast pop shift repeat substring toString values join fill get add'
  ).split(' '),
);
/** Methods that give a number, a boolean, or a text of digits. */
const PLAIN = new Set(
  (
    'indexOf lastIndexOf findIndex findLastIndex includes some every toFixed has test startsWith endsWith ' +
    'charCodeAt codePointAt getTime getDay getDate getMonth getFullYear getHours getMinutes localeCompare ' +
    'toLocaleDateString toLocaleTimeString toLocaleString contains getBoundingClientRect'
  ).split(' '),
);
/** Methods that call their argument with (element, index, list). */
const EACH = new Set('map flatMap forEach filter some every find findIndex findLast sort'.split(' '));
/** Methods that write their arguments into their object. */
const FILL = new Set(['push', 'unshift', 'set', 'add', 'splice']);
/** Properties that are always numbers, whoever holds them. */
const NUMBERS = new Set([
  'length',
  'size',
  'scrollTop',
  'checked',
  'clientX',
  'clientY',
  'scrollX',
  'scrollY',
  'scrollHeight',
  'offsetWidth',
  'offsetHeight',
  'clientWidth',
  'clientHeight',
]);
/** Properties of the page: what they hold was typed or already shown. */
const DOM = new Set(['value', 'textContent', 'innerHTML', 'innerText', 'dataset', 'target', 'currentTarget']);

const isFn = (n) => /^(Arrow)?Function(Expression|Declaration)?$/.test(n.type);
const nameOf = (key) => (key.type === 'Identifier' ? key.name : String(key.value));

/** Nearest function around a node. */
function functionAround(n) {
  let p = n.parent;
  while (p && !isFn(p)) p = p.parent;
  return p;
}

/**
 * The analysis.
 * @param {Object.<string, string>} trusted What is taken as safe, and why: a property (`name`), a
 *   function (`name()`), or an expression of one file (`path expression`).
 */
export class HtmlFlow {
  constructor(trusted) {
    this.trusted = trusted;
    /** Module of each node's root, variable of each identifier. */
    this.mod = new Map();
    this.vars = new Map();
    /** Values written to each property name; functions by property name. */
    this.writes = new Map();
    /** Calls of each function: { args, each } (`each`: called on the elements of a list). */
    this.calls = new Map();
    /** Values returned by each function. */
    this.returns = new Map();
    /** Functions each node may stand for, once found; `follow`: parameters included. */
    this.known = new Map();
    this.follow = false;
    /** Why a node is unsafe. */
    this.unsafe = new Map();
    for (const m of MODULES.values()) if (!m.path.includes('/locales/')) this.index(m);
    for (const m of MODULES.values()) for (const n of m.nodes) this.indexCall(n);
    // Calls of a parameter (`cb(x)`): known now that the calls of its function are.
    this.known = new Map();
    this.follow = true;
    for (const m of MODULES.values()) for (const n of m.nodes) this.indexParameterCall(n);
    this.known = new Map();
  }

  /** Notes what a module defines: variables, returned values, properties written. */
  index(m) {
    for (const n of m.nodes) this.mod.set(n, m);
    for (const scope of m.scopes.scopes) {
      for (const r of scope.references) if (r.resolved) this.vars.set(r.identifier, r.resolved);
      for (const v of scope.variables) for (const d of v.defs) if (d.name) this.vars.set(d.name, v);
    }
    const write = (key, value) => {
      if (!this.writes.has(key)) this.writes.set(key, []);
      this.writes.get(key).push(value);
    };
    for (const n of m.nodes) {
      if (isFn(n) && !this.returns.has(n))
        this.returns.set(n, n.body.type === 'BlockStatement' ? [] : [n.body]);
      if (n.type === 'ReturnStatement' && n.argument) this.returns.get(functionAround(n)).push(n.argument);
      if (n.type === 'Property' && n.parent.type === 'ObjectExpression' && !n.computed)
        write(nameOf(n.key), n.value);
      if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && !n.left.computed)
        write(nameOf(n.left.property), n.right);
      if ((n.type === 'PropertyDefinition' || n.type === 'MethodDefinition') && n.value)
        write(nameOf(n.key), n.value);
    }
  }

  /** Notes which functions a call may reach, and with what. */
  indexCall(n) {
    if (n.type !== 'CallExpression' && n.type !== 'NewExpression') return;
    const add = (f, call) => {
      if (!this.calls.has(f)) this.calls.set(f, []);
      this.calls.get(f).push(call);
    };
    const { callee } = n;
    const method = callee.type === 'MemberExpression' && !callee.computed ? callee.property.name : '';
    if (!THROUGH.has(method) && !EACH.has(method))
      for (const f of this.functions(callee)) add(f, { args: n.arguments });
    if (!EACH.has(method) && !/^replace/.test(method) && (THROUGH.has(method) || PLAIN.has(method))) return;
    if (['Math', 'Number', 'Object'].includes(callee.object?.name) || method === 'isArray') return;
    n.arguments.forEach((a, i) => {
      for (const f of this.functions(a)) {
        if (i === 0 && EACH.has(method)) add(f, { each: callee.object, both: method === 'sort' });
        else if (i === 0 && method === 'reduce') add(f, { each: callee.object, start: n.arguments[1] });
        else if (i === 1 && method === 'from') add(f, { from: n.arguments[0] });
        else if (i === 1 && /^replace/.test(method)) add(f, { each: callee.object, both: true });
        else if (!this.callsItsArgument(callee, i)) add(f, { unknown: textOf(this.mod.get(n), callee) });
      }
    });
  }

  /** Notes the calls of the functions received as parameters. */
  indexParameterCall(n) {
    if (n.type !== 'CallExpression' || n.callee.type !== 'Identifier') return;
    if (this.vars.get(n.callee)?.defs[0]?.type !== 'Parameter') return;
    for (const f of this.functions(n.callee)) {
      if (!this.calls.has(f)) this.calls.set(f, []);
      this.calls.get(f).push({ args: n.arguments });
    }
  }

  /** Is the function called one of ours, so that its calls to the argument are seen? */
  callsItsArgument(callee, i) {
    const list = this.functions(callee);
    return list.length > 0 && list.every((f) => f.params[i]);
  }

  /** The declaration a variable imported from another module stands for. */
  imported(def, m) {
    const from = m.imports.find((x) => x.line === def.parent.loc.start.line)?.from;
    const other = MODULES.get(from);
    if (!other || def.node.type === 'ImportNamespaceSpecifier') return { other };
    const name = def.node.type === 'ImportDefaultSpecifier' ? 'default' : nameOf(def.node.imported);
    return { other, variable: this.exported(other, name) };
  }

  /** The variable a module exports under a name, through the modules that only pass it on. */
  exported(m, name) {
    for (const n of m.ast.body) {
      if (n.type === 'ExportNamedDeclaration')
        for (const s of n.specifiers)
          if (nameOf(s.exported) === name) {
            const from = n.source && m.imports.find((x) => x.line === n.loc.start.line)?.from;
            return n.source ? this.exported(MODULES.get(from), nameOf(s.local)) : this.vars.get(s.local);
          }
      if (n.type === 'ExportAllDeclaration') {
        const from = m.imports.find((x) => x.line === n.loc.start.line)?.from;
        const v = this.exported(MODULES.get(from), name);
        if (v) return v;
      }
    }
    return m.scopes.scopes.find((s) => s.type === 'module').set.get(name);
  }

  /** The module a name stands for (`import * as name`), if it does. */
  namespace(id) {
    const def = this.vars.get(id)?.defs[0];
    return def?.node.type === 'ImportNamespaceSpecifier' ? this.imported(def, this.moduleOf(id)).other : null;
  }

  /**
   * The object literals of a constant table an expression stands for: the table itself
   * (`SIZES.small`), or one of its rows (`SIZES.find(…).label`, `SIZES.map((x) => x.label)`).
   * @returns {?Array.<Object>} `null` when they are not all known.
   */
  objects(n, depth = 0) {
    const literal = this.constant(n, depth);
    const list = literal?.type === 'ArrayExpression' ? literal.elements : [literal];
    const all = list.map((x) => (x?.type === 'CallExpression' ? this.constant(x, depth) : x));
    const plain = (x) =>
      x?.type === 'ObjectExpression' && x.properties.every((p) => p.type === 'Property' && !p.computed);
    return all.length && all.every(plain) ? all : null;
  }

  /** Values written to a field of a variable only ever used as `x.field`; `null` for the others. */
  localWrites(id, field) {
    const v = this.vars.get(id);
    const init =
      v?.defs[0]?.type === 'Variable' && v.defs[0].node.id === v.defs[0].name && v.defs[0].node.init;
    if (init?.type !== 'ObjectExpression' || !this.objects(init)) return null;
    const out = init.properties.filter((p) => nameOf(p.key) === field).map((p) => p.value);
    for (const r of v.references) {
      const p = r.identifier.parent;
      if (r.init) continue;
      if (p.type !== 'MemberExpression' || p.object !== r.identifier || p.computed) return null;
      if (p.property.name === field && p.parent.type === 'AssignmentExpression' && p.parent.left === p)
        out.push(p.parent.right);
    }
    return out;
  }

  /** The literal a constant stands for, or the one it is a row of. */
  constant(n, depth) {
    if (!n || depth > 6) return null;
    if (n.type === 'ObjectExpression' || n.type === 'ArrayExpression') return n;
    if (n.type === 'ChainExpression') return this.constant(n.expression, depth);
    if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression') {
      if (n.callee.object.name === 'Object' && n.callee.property.name === 'freeze')
        return this.constant(n.arguments[0], depth + 1);
      return ['find', 'filter', 'slice', 'at'].includes(n.callee.property.name)
        ? this.constant(n.callee.object, depth + 1)
        : null;
    }
    let v = n.type === 'Identifier' && this.vars.get(n);
    if (v?.defs?.[0]?.type === 'ImportBinding')
      v = this.imported(v.defs[0], this.moduleOf(v.defs[0].node)).variable;
    const d = v?.defs?.[0];
    if (!d) return null;
    if (d.type === 'Variable' && d.parent.kind === 'const' && d.node.id.type === 'Identifier') {
      const written = v.references.some((r) => {
        const p = r.identifier.parent;
        return (
          p.type === 'MemberExpression' &&
          p.object === r.identifier &&
          p.parent.type === 'AssignmentExpression' &&
          p.parent.left === p
        );
      });
      return written ? null : this.constant(d.node.init, depth + 1);
    }
    const calls = d.type === 'Parameter' && d.node.params[0] === d.name && this.calls.get(d.node);
    return calls && calls.length === 1 && calls[0].each ? this.constant(calls[0].each, depth + 1) : null;
  }

  /** Functions an expression may stand for (each one once). */
  functions(n, depth = 0) {
    if (depth > 6 || !n) return [];
    if (this.known.has(n)) return this.known.get(n);
    this.known.set(n, []);
    const list = [...new Set(this.possible(n, depth))];
    this.known.set(n, list);
    return list;
  }

  possible(n, depth) {
    if (isFn(n)) return [n];
    if (n.type === 'ConditionalExpression' || n.type === 'LogicalExpression')
      return [n.consequent || n.left, n.alternate || n.right].flatMap((x) => this.functions(x, depth + 1));
    if (n.type === 'Identifier') return this.functionsOf(this.vars.get(n), depth);
    // A function made by another one, or taken from a table.
    if (n.type === 'CallExpression' && this.follow)
      return this.functions(n.callee, depth + 1)
        .flatMap((f) => this.returns.get(f))
        .flatMap((x) => this.functions(x, depth + 1));
    if (n.type === 'MemberExpression' && n.computed)
      return (this.objects(n.object) || [])
        .flatMap((o) => o.properties)
        .flatMap((p) => this.functions(p.value, depth + 1));
    if (n.type === 'MemberExpression' && !n.computed && n.property.type === 'Identifier') {
      const space = n.object.type === 'Identifier' && this.namespace(n.object);
      if (space) return this.functionsOf(this.exported(space, n.property.name), depth);
      return (this.writes.get(n.property.name) || []).flatMap((v) => this.functions(v, depth + 1));
    }
    return [];
  }

  /** Functions a variable may hold. */
  functionsOf(v, depth) {
    return (v?.defs || []).flatMap((d) => {
      if (d.type === 'FunctionName') return [d.node];
      if (d.type === 'ClassName')
        return d.node.body.body.filter((x) => x.kind === 'constructor').map((x) => x.value);
      if (d.type === 'Variable' && d.node.id.type === 'Identifier')
        return this.functions(d.node.init, depth + 1);
      if (d.type === 'ImportBinding')
        return this.functionsOf(this.imported(d, this.moduleOf(d.node)).variable, depth + 1);
      if (d.type === 'Parameter' && this.follow) {
        const i = d.node.params.indexOf(d.name);
        return (this.calls.get(d.node) || []).flatMap((c) => this.functions(c.args?.[i], depth + 1));
      }
      return [];
    });
  }

  moduleOf(n) {
    while (n && !this.mod.has(n)) n = n.parent;
    return this.mod.get(n);
  }

  /**
   * Runs the analysis on some expressions.
   * @param {Array.<Object>} nodes
   * @returns {Map.<Object, string>} The unsafe ones, and where the doubt comes from.
   */
  run(nodes) {
    do {
      this.changed = false;
      this.seen = new Set();
      nodes.forEach((n) => this.check(n));
    } while (this.changed);
    return new Map(nodes.filter((n) => this.unsafe.has(n)).map((n) => [n, this.unsafe.get(n)]));
  }

  /** Why an expression is unsafe, or `null`. */
  check(n) {
    if (!n) return null;
    if (this.unsafe.has(n)) return this.unsafe.get(n);
    if (this.seen.has(n)) return null;
    this.seen.add(n);
    const why = this.look(n);
    if (why) {
      this.unsafe.set(n, why);
      this.changed = true;
    }
    return why;
  }

  /** First reason among several expressions. */
  any(list) {
    for (const n of list) {
      const why = this.check(n);
      if (why) return why;
    }
    return null;
  }

  /** An expression whose origin is unknown. */
  doubt(n) {
    const m = this.moduleOf(n);
    return `${textOf(m, n).replace(/\s+/g, ' ').slice(0, 80)} (${where(m, n)})`;
  }

  look(n) {
    switch (n.type) {
      case 'Literal':
      case 'UnaryExpression':
      case 'UpdateExpression':
      case 'ArrowFunctionExpression':
      case 'FunctionExpression':
        return null;
      case 'TemplateLiteral':
        return this.any(n.expressions);
      case 'BinaryExpression':
        return n.operator === '+' ? this.any([n.left, n.right]) : null;
      case 'LogicalExpression':
        // `a && b` gives `a` only when it is empty, zero or missing.
        return this.any(n.operator === '&&' ? [n.right] : [n.left, n.right]);
      case 'ConditionalExpression':
        return this.any([this.guard(n) || n.consequent, n.alternate]);
      case 'ArrayExpression':
        return this.any(n.elements);
      case 'ObjectExpression':
        return this.any(n.properties.map((p) => p.argument || p.value));
      case 'SpreadElement':
      case 'AwaitExpression':
        return this.check(n.argument);
      case 'ChainExpression':
        return this.check(n.expression);
      case 'AssignmentExpression':
        return this.check(n.right);
      case 'SequenceExpression':
        return this.check(n.expressions.at(-1));
      case 'Identifier':
        return this.identifier(n);
      case 'MemberExpression':
        return this.member(n);
      case 'CallExpression':
        return this.call(n);
      case 'NewExpression':
        return ['Set', 'Map', 'Array', 'Date'].includes(n.callee.name)
          ? this.any(n.arguments)
          : this.doubt(n);
      default:
        return this.doubt(n);
    }
  }

  /** `LIST.includes(x) ? x : …`: the list, to check instead of `x`. */
  guard(n) {
    const m = this.moduleOf(n);
    let test = n.test;
    while (test.type === 'LogicalExpression' && test.operator === '&&') test = test.right;
    const same =
      test.type === 'CallExpression' && textOf(m, test.arguments[0] || test) === textOf(m, n.consequent);
    return same && test.callee.property?.name === 'includes' ? test.callee.object : null;
  }

  identifier(n) {
    if (['undefined', 'NaN', 'Infinity'].includes(n.name)) return null;
    const v = this.vars.get(n);
    return v ? this.variable(v, n) : this.doubt(n);
  }

  /** A variable: everything written to it. */
  variable(v, at) {
    for (const d of v.defs) {
      let why = null;
      if (d.type === 'ImportBinding') {
        const { variable } = this.imported(d, this.moduleOf(d.node));
        why = variable ? this.variable(variable, at) : this.doubt(at);
      } else if (d.type === 'Parameter') why = this.parameter(d);
      else if (d.type === 'Variable') {
        const loop = d.node.parent.parent;
        const source =
          /^For(Of|In)/.test(loop.type) && loop.left === d.node.parent ? loop.right : d.node.init;
        if (loop.type === 'ForInStatement') why = this.doubt(at);
        else why = this.pattern(d.node.id, d.name, () => this.check(source));
      } else if (d.type !== 'FunctionName' && d.type !== 'ClassName') why = this.doubt(at);
      if (why) return why;
    }
    for (const r of v.references) {
      const id = r.identifier;
      if (r.writeExpr && !r.init && !(id.parent.type === 'UpdateExpression')) {
        const why = this.check(r.writeExpr);
        if (why) return why;
      }
      // `list.push(x)`, `list[i] = x`.
      const p = id.parent;
      if (p.type !== 'MemberExpression' || p.object !== id) continue;
      const g = p.parent;
      if (p.computed && g.type === 'AssignmentExpression' && g.left === p) {
        const why = this.check(g.right);
        if (why) return why;
      } else if (!p.computed && FILL.has(p.property.name) && g.type === 'CallExpression' && g.callee === p) {
        const why = this.any(g.arguments);
        if (why) return why;
      }
    }
    return null;
  }

  /**
   * A name taken out of a pattern (`{ a, b: [c] }`).
   * @param {Object} pattern
   * @param {Object} name Its identifier.
   * @param {function(): ?string} whole Check of the whole value.
   */
  pattern(pattern, name, whole) {
    let p = name;
    while (p !== pattern) {
      p = p.parent;
      if (p.type === 'AssignmentPattern' && p.left !== name) continue;
      if (p.type === 'AssignmentPattern') {
        const why = this.check(p.right);
        if (why) return why;
      }
      if (p.type === 'RestElement') return whole();
      if (p.type === 'Property' && !p.computed) return this.property(nameOf(p.key), name);
    }
    return whole();
  }

  /** A parameter: what it gets at every call. */
  parameter(d) {
    const fn = d.node;
    const i = fn.params.findIndex((p) => d.name.range[0] >= p.range[0] && d.name.range[1] <= p.range[1]);
    return this.pattern(fn.params[i], d.name, () => {
      const calls = this.calls.get(fn) || [];
      if (!calls.length) return this.doubt(d.name) + ' never called';
      for (const c of calls) {
        let why = null;
        if (c.unknown) why = `${this.doubt(d.name)} given by ${c.unknown}`;
        else if (c.args) why = this.check(c.args[i]);
        else if (c.from) why = i === 0 ? this.check(c.from) : null;
        else if (c.start)
          why = i === 0 ? this.any([c.start, ...this.returns.get(fn)]) : i === 1 && this.check(c.each);
        else if (i === 0 || c.both) why = this.check(c.each);
        if (why) return why;
      }
      return null;
    });
  }

  /** A property, whoever holds it: everything written under that name. */
  property(name, at) {
    if (NUMBERS.has(name) || name in this.trusted) return null;
    if (DOM.has(name) || !this.writes.has(name)) return this.doubt(at);
    const why = this.any(this.writes.get(name));
    return why && `.${name} <- ${why.replace(/^(\.\w+ <- ){16,}/, '… ')}`;
  }

  member(n) {
    const m = this.moduleOf(n);
    if (`${m.path} ${textOf(m, n)}` in this.trusted) return null;
    // An object written in the code: its own fields.
    if (!n.computed && !(n.property.name in this.trusted)) {
      const own = this.objects(n.object)?.map((o) =>
        o.properties.find((p) => nameOf(p.key) === n.property.name),
      );
      if (own) return this.any(own.filter(Boolean).map((p) => p.value));
    }
    // A local object that never leaves its function: what is written to it there.
    const uses = n.object.type === 'Identifier' && !n.computed && this.localWrites(n.object, n.property.name);
    if (uses) return this.any(uses);
    // `module.name`.
    const def = n.object.type === 'Identifier' && this.namespace(n.object);
    if (def && !n.computed) {
      const v = this.exported(def, n.property.name);
      return v ? this.variable(v, n) : this.doubt(n);
    }
    if (n.computed) return this.check(n.object);
    return this.property(n.property.name, n);
  }

  call(n) {
    const { callee } = n;
    if (callee.type === 'Identifier') {
      if (callee.name === 'esc' || ['Number', 'parseInt', 'parseFloat', 'Boolean'].includes(callee.name))
        return null;
      // t() gives a text of the dictionary with its parameters in it, or the key if it is unknown.
      if (callee.name === 't' || callee.name === 'String' || callee.name === 'Array')
        return this.any(n.arguments);
    } else if (callee.type === 'MemberExpression' && !callee.computed) {
      const name = callee.property.name;
      const owner = callee.object.name;
      if (owner === 'Math' || PLAIN.has(name) || (owner === 'Date' && name === 'now')) return null;
      if (name === 'keys' && callee.object.callee?.name === 'Array') return null;
      if (name === 'exec' || name === 'match') return this.matched(n);
      if (owner === 'Object') return this.check(n.arguments[0]);
      if (owner === 'Array' && name === 'from')
        return n.arguments[1] ? this.results(n.arguments[1], n) : this.check(n.arguments[0]);
      if (name === 'map' || name === 'flatMap') return this.results(n.arguments[0], n);
      if (name === 'reduce') return this.results(n.arguments[0], n) || this.check(n.arguments[1]);
      if (/^replace/.test(name) && this.functions(n.arguments[1]).length)
        return this.check(callee.object) || this.results(n.arguments[1], n);
      if (THROUGH.has(name) && !(owner && this.functions(callee).length))
        return this.any([callee.object, ...n.arguments]);
    }
    return this.results(callee, n);
  }

  /** The groups of a regular expression: safe when it cannot match a character special in HTML. */
  matched(n) {
    let re = n.callee.property.name === 'exec' ? n.callee.object : n.arguments[0];
    if (re.type === 'Identifier') re = this.vars.get(re)?.defs[0]?.node.init || re;
    if (re.regex && !/[<>&"']|(^|[^\\])(\\\\)*\.|\[\^|\\[SWD]/.test(re.regex.pattern)) return null;
    return this.any([n.callee.object, ...n.arguments].filter((x) => !x.regex)) || null;
  }

  /** What the functions an expression stands for may return (the trusted ones aside, `name()`). */
  results(f, at) {
    if (`${f.name}()` in this.trusted || f.name === 'esc' || f.name === 'Number' || f.name === 'Boolean')
      return null;
    if (f.name === 'String') return this.check(at.callee.object);
    const list = this.functions(f);
    if (!list.length) return this.doubt(at);
    for (const fn of list) {
      const why = this.any(this.returns.get(fn));
      if (why) return why;
    }
    return null;
  }
}
