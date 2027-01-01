// Whole, realistic screens of an app, rendered by the installed Buefy itself.
//
// The page loads Vue and Buefy's own browser builds and mounts real components,
// so the markup, the positions of overlays and the open states are always those
// of the Buefy version in node_modules. (scripts/gallery.mjs is the other page:
// static markup, one section per component.)
//
// Views:
//   overview  navbar, side menu, figures, tabs, a table with checked and selected
//             rows, an open dropdown, a message and toasts
//   form      every form control, with errors, plus messages and notifications
//   dialog    the overview behind an open dialog, with a snackbar
//
// The page sets window.screenReady to true when everything is mounted and open,
// and it can be steered from its URL (?view=form&theme=glass&scheme=dark), which
// the side-by-side sheet uses.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { escapeHtml } from './gallery.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const lib = (file) => readFileSync(path.join(root, 'node_modules', file), 'utf8')
// BUEFY_DIR=/path/to/buefy takes another version, as the tests do for its CSS.
const buefy = (file) => readFileSync(path.join(process.env.BUEFY_DIR ?? path.join(root, 'node_modules/buefy'), file), 'utf8')

export const VIEWS = ['overview', 'form', 'dialog']

// Line icons on a 24px grid, drawn for this page so that it needs no icon font.
const ICONS = {
  account: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1-4 4-5 8-5s7 1 8 5',
  alert: 'M12 4 2.5 20h19zM12 10v5M12 17.5v.5',
  'alert-circle': 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v6M12 16v.5',
  archive: 'M4 5h16v4H4zM6 9v10h12V9M10 13h4',
  'arrow-up': 'M12 20V5M6 11l6-6 6 6',
  bell: 'M6 17V11a6 6 0 0 1 12 0v6l2 1H4zM10 21h4',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  chart: 'M5 20V10M12 20V4M19 20v-7',
  check: 'M5 13l5 5L20 7',
  'check-circle': 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12l3 3 5-6',
  'chevron-down': 'M6 9l6 6 6-6',
  'chevron-left': 'M15 5l-7 7 7 7',
  'chevron-right': 'M9 5l7 7-7 7',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  close: 'M6 6l12 12M18 6 6 18',
  'close-circle': 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 9l6 6M15 9l-6 6',
  cog: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M5.6 18.4l2.2-2.2M16.2 7.8l2.2-2.2',
  download: 'M12 4v11M7 11l5 5 5-5M4 20h16',
  eye: 'M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  information: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7v.5',
  magnify: 'M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 15l6 6',
  'menu-down': 'M7 10l5 5 5-5z',
  'menu-up': 'M7 14l5-5 5 5z',
  minus: 'M5 12h14',
  package: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8',
  pencil: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4',
  plus: 'M12 5v14M5 12h14',
  star: 'M12 3l2.8 6 6.2.7-4.6 4.3 1.3 6.5L12 17.3l-5.7 3.2 1.3-6.5L3 9.7 9.2 9z',
  truck: 'M2 6h12v11H2zM14 10h4l4 4v3h-8M7 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM18 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  upload: 'M12 16V5M7 9l5-5 5 5M4 20h16'
}

const NAVBAR = `
  <b-navbar :mobile-burger="true" class="s-navbar" type="">
    <template #brand>
      <b-navbar-item href="#"><b-icon icon="package"></b-icon><strong>Harbour</strong></b-navbar-item>
    </template>
    <template #start>
      <b-navbar-item href="#" active>Orders</b-navbar-item>
      <b-navbar-item href="#">Customers</b-navbar-item>
      <b-navbar-dropdown label="Reports" boxed>
        <b-navbar-item href="#">Sales</b-navbar-item>
        <b-navbar-item href="#">Stock</b-navbar-item>
      </b-navbar-dropdown>
    </template>
    <template #end>
      <b-navbar-item tag="div">
        <div class="buttons">
          <b-button icon-left="bell" aria-label="Alerts"></b-button>
          <b-button type="is-primary" icon-left="plus">New order</b-button>
        </div>
      </b-navbar-item>
    </template>
  </b-navbar>`

const MENU = `
  <b-menu class="s-menu" :activable="false">
    <b-menu-list label="Work">
      <b-menu-item icon="home" label="Home"></b-menu-item>
      <b-menu-item icon="package" label="Orders" model-value expanded>
        <b-menu-item label="Open"></b-menu-item>
        <b-menu-item label="Late"></b-menu-item>
      </b-menu-item>
      <b-menu-item icon="truck" label="Deliveries"></b-menu-item>
      <b-menu-item icon="chart" label="Reports"></b-menu-item>
    </b-menu-list>
    <b-menu-list label="Account">
      <b-menu-item icon="cog" label="Settings"></b-menu-item>
      <b-menu-item icon="archive" label="Archive" disabled></b-menu-item>
    </b-menu-list>
  </b-menu>`

const OVERVIEW = `
  <div class="s-head">
    <div>
      <b-breadcrumb><b-breadcrumb-item href="#">Home</b-breadcrumb-item><b-breadcrumb-item href="#" active>Orders</b-breadcrumb-item></b-breadcrumb>
      <h1 class="title is-3">Orders</h1>
    </div>
    <div class="buttons">
      <b-button icon-left="download">Export</b-button>
      <b-dropdown ref="actions" class="s-actions" position="is-bottom-left" aria-role="menu" :mobile-modal="false" :close-on-click="false">
        <template #trigger><b-button icon-right="menu-down">Actions</b-button></template>
        <b-dropdown-item aria-role="menuitem">Assign a driver</b-dropdown-item>
        <b-dropdown-item aria-role="menuitem" class="is-active">Mark as packed</b-dropdown-item>
        <b-dropdown-item aria-role="menuitem">Print labels</b-dropdown-item>
        <b-dropdown-item aria-role="menuitem" disabled>Merge orders</b-dropdown-item>
        <b-dropdown-item separator></b-dropdown-item>
        <b-dropdown-item aria-role="menuitem">Cancel orders</b-dropdown-item>
      </b-dropdown>
    </div>
  </div>
  <div class="columns is-multiline is-mobile s-figures">
    <div v-for="f in figures" :key="f.label" class="column is-3-desktop is-3-tablet is-6-mobile">
      <div class="box"><p class="heading">{{ f.label }}</p><p class="title is-4">{{ f.value }}</p><b-tag :type="f.type">{{ f.change }}</b-tag></div>
    </div>
  </div>
  <b-message type="is-warning" title="Two deliveries are late" aria-close-label="Close message">Orders 1042 and 1047 missed their slot. Tell the customers or plan a new one.</b-message>
  <b-tabs v-model="tab" :animated="false">
    <b-tab-item label="Open">
      <b-table :data="orders" v-model:selected="selected" v-model:checked-rows="checked" checkable hoverable paginated :per-page="6" :total="6" default-sort="id" aria-next-label="Next page" aria-previous-label="Previous page" aria-page-label="Page" aria-current-label="Current page">
        <b-table-column field="id" label="Order" sortable numeric width="90" v-slot="p">{{ p.row.id }}</b-table-column>
        <b-table-column field="customer" label="Customer" sortable v-slot="p">{{ p.row.customer }}</b-table-column>
        <b-table-column field="status" label="Status" v-slot="p"><b-tag :type="p.row.type">{{ p.row.status }}</b-tag></b-table-column>
        <b-table-column field="packed" label="Packed" v-slot="p"><b-progress :value="p.row.packed" type="is-primary" size="is-small" :aria-label="'Order ' + p.row.id + ' packed'"></b-progress></b-table-column>
        <b-table-column field="total" label="Total" numeric sortable v-slot="p">{{ p.row.total }}</b-table-column>
      </b-table>
    </b-tab-item>
    <b-tab-item label="Packed">Nothing here yet.</b-tab-item>
    <b-tab-item label="Sent">Nothing here yet.</b-tab-item>
    <b-tab-item label="Refunds" disabled>Nothing here yet.</b-tab-item>
  </b-tabs>`

const FORM = `
  <div class="s-head"><h1 class="title is-3">New order</h1></div>
  <b-message type="is-danger" title="The order was not saved" aria-close-label="Close message">Two fields need your attention: the email address and the delivery date.</b-message>
  <div class="columns">
    <div class="column">
      <div class="card">
        <header class="card-header"><p class="card-header-title">Customer</p></header>
        <div class="card-content">
          <b-field label="Name" label-for="s-name" message="As it should appear on the label."><b-input id="s-name" model-value="Rosa Lindqvist"></b-input></b-field>
          <b-field label="Email" label-for="s-email" type="is-danger" message="This is not an email address."><b-input id="s-email" model-value="rosa.lindqvist" icon="account"></b-input></b-field>
          <b-field label="Discount code" label-for="s-code" type="is-success" message="Ten percent off."><b-input id="s-code" model-value="HARBOUR10"></b-input></b-field>
          <b-field label="Phone" label-for="s-phone"><b-input id="s-phone" placeholder="Optional"></b-input></b-field>
          <b-field label="Customer number" label-for="s-number"><b-input id="s-number" model-value="C-20418" disabled></b-input></b-field>
          <b-field label="Country" label-for="s-country"><b-select id="s-country" model-value="Sweden" expanded><option v-for="c in countries" :key="c">{{ c }}</option></b-select></b-field>
          <b-field label="City" label-for="s-city"><b-autocomplete id="s-city" model-value="Goth" :data="['Gothenburg', 'Gotha']" icon="magnify"></b-autocomplete></b-field>
        </div>
        <footer class="card-footer"><a class="card-footer-item" href="#">Save as draft</a><a class="card-footer-item" href="#">Discard</a></footer>
      </div>
      <b-field class="s-gap" label="Labels" label-for="s-tags"><b-taginput id="s-tags" :model-value="['Fragile', 'Gift']" placeholder="Add a label" aria-close-label="Remove label"></b-taginput></b-field>
      <b-field label="Notes" label-for="s-notes"><b-input id="s-notes" type="textarea" rows="3" maxlength="200" model-value="Ring the bell twice."></b-input></b-field>
    </div>
    <div class="column">
      <div class="box">
        <b-field label="Delivery date" label-for="s-date" type="is-danger" message="Choose a day after today."><b-datepicker id="s-date" :model-value="date" :focused-date="date" icon="calendar" locale="en-GB" :mobile-native="false" aria-next-label="Next month" aria-previous-label="Previous month"></b-datepicker></b-field>
        <b-field label="Quantity" label-for="s-quantity"><b-numberinput id="s-quantity" :model-value="3" controls-position="compact"></b-numberinput></b-field>
        <b-field label="Insurance"><b-slider :model-value="60" aria-label="Insurance"></b-slider></b-field>
        <b-field label="Priority"><b-rate :model-value="3" icon="star"></b-rate></b-field>
        <div class="field"><b-checkbox :model-value="true">Send a receipt</b-checkbox></div>
        <div class="field"><b-checkbox :model-value="false">Gift wrap</b-checkbox></div>
        <div class="field"><b-checkbox :model-value="true" disabled>Track the parcel</b-checkbox></div>
        <div class="field"><b-radio v-model="speed" native-value="standard" name="s-speed">Standard</b-radio><b-radio v-model="speed" native-value="express" name="s-speed">Express</b-radio></div>
        <div class="field"><b-switch :model-value="true">Tell the customer</b-switch></div>
        <div class="field"><b-switch :model-value="false">Leave with a neighbour</b-switch></div>
        <b-field><b-radio-button v-model="size" native-value="S" name="s-size">Small</b-radio-button><b-radio-button v-model="size" native-value="M" name="s-size">Medium</b-radio-button><b-radio-button v-model="size" native-value="L" name="s-size">Large</b-radio-button></b-field>
        <b-field><b-upload drag-drop expanded><div class="s-drop"><b-icon icon="upload" size="is-medium"></b-icon><p>Drop the invoice here</p></div></b-upload></b-field>
        <b-datepicker inline :model-value="date" :focused-date="date" locale="en-GB" aria-next-label="Next month" aria-previous-label="Previous month"></b-datepicker>
      </div>
    </div>
  </div>
  <div class="buttons s-buttons">
    <b-button type="is-primary">Save order</b-button><b-button>Cancel</b-button><b-button type="is-danger">Delete</b-button><b-button type="is-primary" outlined>Preview</b-button><b-button type="is-primary" loading>Saving</b-button><b-button type="is-primary" disabled>Send</b-button><b-button type="is-text">Help</b-button>
    <b-button type="is-link">Link</b-button><b-button type="is-info">Info</b-button><b-button type="is-success">Success</b-button><b-button type="is-warning">Warning</b-button>
  </div>
  <b-notification type="is-info" aria-close-label="Close notification">Prices include tax.</b-notification>
  <b-notification aria-close-label="Close notification">Orders before noon leave the same day.</b-notification>`

const DATA = {
  figures: [
    { label: 'Open', value: '128', change: '12 new', type: 'is-info' },
    { label: 'Packed', value: '64', change: 'on time', type: 'is-success' },
    { label: 'Late', value: '2', change: 'act now', type: 'is-danger' },
    { label: 'Revenue', value: '€18,240', change: 'this week', type: '' }
  ],
  orders: [
    { id: 1041, customer: 'Rosa Lindqvist', status: 'Packed', type: 'is-success', packed: 100, total: '€214.00' },
    { id: 1042, customer: 'Idris Okafor', status: 'Late', type: 'is-danger', packed: 60, total: '€89.50' },
    { id: 1043, customer: 'Mei Tanaka', status: 'New', type: 'is-info', packed: 0, total: '€1,120.00' },
    { id: 1044, customer: 'Tomás Rivera', status: 'Waiting', type: 'is-warning', packed: 35, total: '€42.90' },
    { id: 1045, customer: 'Anna Kowalska', status: 'New', type: 'is-info', packed: 10, total: '€310.75' },
    { id: 1046, customer: 'Samir Haddad', status: 'Draft', type: '', packed: 0, total: '€76.20' }
  ],
  countries: ['Sweden', 'Norway', 'Poland']
}

const SCREENS_CSS = `
.s-app{display:flex;align-items:flex-start;gap:2rem;padding:1.5rem}
.s-side{flex:0 0 12rem}
.s-main{flex:1 1 0;min-width:0}
.s-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:1rem;margin-bottom:1.5rem}
.s-head .title,.s-head .buttons{margin-bottom:0}
.s-head .breadcrumb{margin-bottom:.5rem}
.s-figures .title{margin-bottom:.5rem}
.s-gap{margin-top:1.5rem}
.s-drop{padding:1rem;text-align:center}
.s-buttons{margin-top:1.5rem}
/* On the path, because Buefy's own ".icon svg" rule sets a stroke width of 0. */
.s-icon path{stroke-width:2px}
@media (max-width:768px){.s-app{padding:1rem}.s-side{display:none}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition:none !important;animation:none !important}}
`

// Runs in the page. Serialised with toString(), so it uses nothing from outside.
function mountScreen({ icons, templates, data, views }) {
  const query = new URLSearchParams(location.search)
  const html = document.documentElement
  if (query.get('theme') === 'none') html.removeAttribute('data-buefy-theme')
  else if (query.get('theme')) html.dataset.buefyTheme = query.get('theme')
  if (query.has('bare')) html.dataset.bare = ''
  if (query.get('scheme')) html.dataset.theme = query.get('scheme')
  const asked = query.get('view') ?? html.dataset.view
  const view = views.includes(asked) ? asked : views[0]

  const ScreenIcon = {
    props: ['icon', 'size'],
    computed: {
      path() { return icons[this.icon[1].replace(/^mdi-/, '')] ?? icons.minus },
      paint() { return { fill: /^(mdi-)?(star|menu-)/.test(this.icon[1]) ? 'currentColor' : 'none', stroke: 'currentColor', width: `${this.px}px`, height: `${this.px}px` } },
      px() { return /\d+/.exec(this.size ?? '')?.[0] ?? 16 }
    },
    template: '<svg class="s-icon" viewBox="0 0 24 24" :style="paint" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="path"></path></svg>'
  }
  const app = Vue.createApp({
    data: () => ({
      ...data,
      tab: 0,
      selected: data.orders[3],
      checked: [data.orders[0], data.orders[1]],
      speed: 'standard',
      size: 'M',
      date: new Date(2027, 2, 17)
    }),
    async mounted() {
      await this.$nextTick()
      if (view === 'overview') {
        this.$refs.actions.toggle()
        const toast = { indefinite: true, queue: false, position: 'is-bottom-right' }
        this.$buefy.toast.open({ ...toast, message: 'Order 1041 is packed', type: 'is-success' })
        this.$buefy.toast.open({ ...toast, message: 'Labels sent to the printer' })
      }
      if (view === 'dialog') {
        this.$buefy.snackbar.open({ message: 'Order 1046 archived', actionText: 'Undo', indefinite: true, position: 'is-bottom-left', queue: false })
        this.$buefy.dialog.confirm({
          title: 'Cancel two orders?',
          message: 'Orders 1041 and 1042 will be cancelled and the customers get a refund. You cannot undo this.',
          confirmText: 'Cancel orders',
          cancelText: 'Keep them',
          type: 'is-danger',
          hasIcon: true
        })
      }
      await this.$nextTick()
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      window.screenReady = true
    },
    template: templates[view]
  })
  app.component('ScreenIcon', ScreenIcon)
  app.use(Buefy.default ?? Buefy, { defaultIconComponent: 'ScreenIcon' })
  app.mount('#app')
  // Links in the demo go nowhere.
  document.addEventListener('click', (event) => {
    if (event.target.closest('a[href="#"]')) event.preventDefault()
  })
}

const shell = (main) => `<header>${NAVBAR}</header><div class="s-app"><aside class="s-side">${MENU}</aside><main class="s-main">${main}</main></div>`
const TEMPLATES = { overview: shell(OVERVIEW), form: shell(FORM), dialog: shell(OVERVIEW) }

// sheets: CSS texts in cascade order. htmlAttrs: extra attributes on <html>.
// before / after: extra HTML around the app (the playground's controls).
export function screenHtml({ sheets = [], view = VIEWS[0], htmlAttrs = '', dir = 'ltr', title = 'Buefy themes screens', before = '', after = '', extraCss = '' } = {}) {
  if (!VIEWS.includes(view)) throw new Error(`view must be one of ${VIEWS.join(', ')}, not "${view}"`)
  const options = JSON.stringify({ icons: ICONS, templates: TEMPLATES, data: DATA, views: VIEWS }).replace(/</g, '\\u003c')
  return `<!doctype html>
<html lang="en" dir="${escapeHtml(dir)}" data-view="${view}" ${htmlAttrs}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
${sheets.map((s) => `<style>${s}</style>`).join('\n')}
<style>${SCREENS_CSS}${extraCss}</style>
</head>
<body>
${before}
<div id="app"></div>
<script>${lib('vue/dist/vue.global.prod.js')}</script>
<script>${buefy('dist/buefy.min.js')}</script>
<script>(${mountScreen})(${options})</script>
${after}
</body>
</html>
`
}
