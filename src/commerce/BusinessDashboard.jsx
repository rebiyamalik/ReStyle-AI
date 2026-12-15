import React, { useEffect, useMemo, useState } from 'react';
import {
  Area, Bar, BarChart, CartesianGrid, ComposedChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';
import { useReducedMotion } from 'framer-motion';
import { ArrowUpRight, Download, TrendingUp } from 'lucide-react';
import { configured, api } from '../firebase';
import {
  liveMonths, demoInventory, demoMonths, demoOverhead, forecast, generateDemoOrders,
  kmeansCustomers, salesRecommendations, summarize, whatIf
} from './analytics';

const demoOrders = generateDemoOrders();
const currency = new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 });
const dateLabel = new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const pkr = value => currency.format(value);
const percent = value => value === null ? '—' : value + '%';
const shortMonth = period => dateLabel.format(new Date(period + '-01T00:00:00Z'));
const axisValue = value => Math.abs(value) >= 1000 ? Math.round(value / 1000) + 'k' : value;
const palette = { sales: '#762d53', profit: '#16846d', loss: '#a83e53' };

function Card({ label, value, detail, negative }) {
  return <div className="sales-kpi"><span>{label}</span><strong className={negative ? 'sales-loss' : ''}>{value}</strong><small>{detail}</small></div>;
}

function Panel({ title, subtitle, children, className = '' }) {
  return <section className={'sales-panel ' + className}><h3>{title}</h3>{subtitle && <p className="sub">{subtitle}</p>}{children}</section>;
}

function Range({ label, value, set, min, max, step = 1, money = false }) {
  return <label className="biz-range"><span>{label}<b>{money ? pkr(value) : value}</b></span>
    <input type="range" value={value} onChange={event => set(+event.target.value)} min={min} max={max} step={step} />
  </label>;
}

function exportCSV(name, rows) {
  const csv = rows.map(row => row.map(value => {
    const raw = String(value ?? '');
    const safe = typeof value === 'string' && /^[\s]*[=+@-]/.test(raw) ? "'" + raw : raw;
    return '"' + safe.replaceAll('"', '""') + '"';
  }).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Products({ products }) {
  if (!products.length) return <p className="sub">No delivered products in this period.</p>;
  return <div className="sales-table-wrap" tabIndex={0} role="region" aria-label="Product performance table">
    <table className="sales-table">
      <thead><tr>{['Product', 'Category', 'Units', 'Sales', 'Acquisition cost', 'Gross profit', 'Gross margin'].map(cell => <th key={cell} scope="col">{cell}</th>)}</tr></thead>
      <tbody>{products.map(row => <tr key={row.id}>
        <th scope="row">{row.name}</th><td>{row.category}</td><td>{row.units}</td><td>{pkr(row.revenue)}</td>
        <td>{pkr(row.cost)}</td><td>{pkr(row.grossProfit)}</td><td>{percent(row.grossMargin)}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}

export default function BusinessDashboard({ user, revision }) {
  const animate = !useReducedMotion();
  const [mode, setMode] = useState('live');
  const [live, setLive] = useState(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [price, setPrice] = useState(1800);
  const [cost, setCost] = useState(950);
  const [units, setUnits] = useState(20);
  const [shipping, setShipping] = useState(2500);
  const [fees, setFees] = useState(0);
  const [clusters, setClusters] = useState(3);
  const [horizon, setHorizon] = useState(3);
  const isLive = mode === 'live';
  const activeLive = live?.uid === user?.uid ? live?.data : null;
  const months = isLive ? activeLive?.months || liveMonths(new Date()) : demoMonths;
  const summary = useMemo(() => isLive
    ? summarize(activeLive?.orders, activeLive?.products, { months })
    : summarize(demoOrders, demoInventory, { months, overhead: demoOverhead }), [isLive, activeLive, months]);
  const kpi = summary.kpi;
  const prediction = useMemo(() => {
    const history = isLive ? summary.monthly.slice(0, -1) : summary.monthly;
    return forecast(history.some(month => month.revenue > 0) ? history : [], horizon);
  }, [summary.monthly, horizon, isLive]);
  const segments = useMemo(() => kmeansCustomers(summary.customers, Math.min(clusters, summary.customers.length)), [summary.customers, clusters]);
  const recommendations = useMemo(() => salesRecommendations(summary), [summary]);
  const scenario = whatIf({ price, cost, units, shipping, fees });
  const groupCounts = Array.from({ length: clusters }, (_, index) => ({
    group: 'Group ' + (index + 1), buyers: segments.clusters.filter(buyer => buyer.cluster === index).length
  }));
  const chartRows = summary.monthly.map(row => ({
    ...row, label: shortMonth(row.month).split(' ')[0], positive: Math.max(0, row.profit), negative: Math.min(0, row.profit)
  }));

  useEffect(() => {
    if (!isLive || !configured || !user) return;
    let current = true;
    setError('');
    api('analytics', { user }).then(data => {
      if (current) setLive({ uid: user.uid, data });
    }).catch(failure => {
      if (current) setError(failure.message);
    });
    return () => { current = false; };
  }, [user, revision, reload, isLive]);

  return <section className="section sales-dashboard">
    <div className="sales-heading">
      <div><p className="eyebrow">ReStyle AI · Business Intelligence</p><h2>One year in <em>sales.</em></h2>
        <p className="sub">{shortMonth(months[0])} – {shortMonth(months.at(-1))} · PKR</p></div>
      <div className="sales-controls">
        <button type="button" onClick={() => setMode('live')} aria-pressed={isLive}>Live sales</button>
        <button type="button" onClick={() => setMode('demo')} aria-pressed={!isLive}>Sample data</button>
        {isLive && <button type="button" onClick={() => setReload(value => value + 1)}>Refresh</button>}
      </div>
    </div>
    <div className="sales-notice">
      <strong>{isLive ? 'Live Firebase records' : 'Simulated sales for presentation'}</strong>
      <span>{isLive ? 'The last 12 months including this month to date. Net sales include collected delivery fees.' : 'Twelve months of sample transactions based on the current shop catalog.'}</span>
    </div>
    {isLive && activeLive?.truncated && <p className="biz-warning">The live query reached its record limit. Totals may be incomplete.</p>}
    {error && <p role="alert" className="biz-error">{error}</p>}
    {isLive && !activeLive && !error && <p role="status" className="sub">Loading Firebase sales…</p>}
    {(!isLive || activeLive) && <>
    <div className="sales-kpis">
      <Card label="Net sales" value={pkr(kpi.revenue)} detail="Delivered orders after discounts" />
      <Card label="Gross profit" value={pkr(kpi.grossProfit)} detail={percent(kpi.grossMargin) + ' gross margin'} negative={kpi.grossProfit < 0} />
      <Card label={kpi.profit < 0 ? 'Recorded loss' : 'Recorded profit'} value={pkr(kpi.profit)} detail={percent(kpi.margin) + ' after recorded expenses'} negative={kpi.profit < 0} />
      <Card label="Total recorded cost" value={pkr(kpi.cost)} detail="Inventory sold, shipping and expenses" />
      <Card label="Delivered orders" value={kpi.deliveredOrders + ' / ' + kpi.totalOrders} detail={kpi.units + ' units sold · ' + kpi.pendingOrders + ' pending'} />
      <Card label="Average order value" value={pkr(kpi.averageOrderValue)} detail="Net sales per delivered order" />
      <Card label="Repeat purchase rate" value={percent(kpi.repeatRate)} detail={kpi.uniqueCustomers + ' identifiable buyers'} />
      <Card label="Cancelled / returned" value={kpi.cancelledOrders + ' / ' + kpi.returnedOrders} detail={percent(kpi.cancellationRate) + ' cancelled · ' + percent(kpi.returnRate) + ' returned'} />
    </div>
    <div className="sales-grid">
      <Panel title="Monthly sales and profit" subtitle="Delivered sales and recorded profit or loss for every month in the report." className="sales-main-chart">
        <div className="sales-chart" role="img" aria-label="Monthly net sales with profit and loss columns">
          <ResponsiveContainer width="100%" height="100%"><ComposedChart data={chartRows} margin={{ left: -12, right: 8 }}>
            <CartesianGrid vertical={false} stroke="#eee7ec" />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} tickMargin={8} />
            <YAxis tickFormatter={axisValue} tick={{ fontSize: 11 }} />
            <Tooltip formatter={pkr} /><Legend />
            <Area isAnimationActive={animate} name="Net sales" type="monotone" dataKey="revenue" fill="#efdce8" fillOpacity={.65} stroke={palette.sales} strokeWidth={3} />
            <Bar isAnimationActive={animate} name="Profit" dataKey="positive" fill={palette.profit} radius={[4, 4, 0, 0]} />
            <Bar isAnimationActive={animate} name="Loss" dataKey="negative" fill={palette.loss} radius={[0, 0, 4, 4]} />
          </ComposedChart></ResponsiveContainer>
        </div>
      </Panel>
      <Panel title="From sales to profit">
        <dl className="sales-breakdown">
          {[
            ['Delivered sales', kpi.revenue], ['Included delivery fees', kpi.deliveryRevenue], ['Cost of goods sold', kpi.cogs], ['Gross profit', kpi.grossProfit],
            ['Delivery expenses', kpi.shipping], ['Other order expenses', kpi.expenses], ['Recorded overhead', kpi.overhead],
            ['Recorded profit / loss', kpi.profit]
          ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{pkr(value)}</dd></div>)}
        </dl>
        <p className="sub">Revenue is recorded on delivery. Returned and cancelled orders contribute any recorded costs. Profit excludes unrecorded tax and expenses.</p>
      </Panel>
    </div>
    <Panel title="Sales optimization" subtitle={isLive ? 'Experiments based on the reported transactions.' : 'Experiments based on the simulated transactions.'}>
      {recommendations.length ? <div className="sales-recommendations">{recommendations.map(item => <article key={item.title}>
        <TrendingUp size={19} aria-hidden="true"/><h4>{item.title}</h4><p>{item.finding}</p><p>{item.action}</p>
      </article>)}</div> : <p className="sub">Recommendations appear once there are orders in the reporting period.</p>}
    </Panel>
    <Panel title="Performance by product" subtitle="Product gross profit subtracts acquisition cost. Order expenses and overhead are shown in the annual totals.">
      <Products products={summary.products}/>
      <p className="sub">{pkr(kpi.inventoryCost)} inventory cost · {kpi.lowStock} products at one unit or fewer · {pkr(kpi.discounts)} of recorded discounts on delivered orders.</p>
    </Panel>
    <details className="sales-panel sales-details">
      <summary>Model evaluation and break-even calculator</summary>
      <div className="sales-grid">
        <Panel title="Gross profit by category" subtitle="Compare categories before order expenses and overhead.">
          <div className="sales-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={summary.categories} layout="vertical" margin={{right:12}}>
            <CartesianGrid horizontal={false} stroke="#eee7ec"/>
            <XAxis type="number" tickFormatter={axisValue} tick={{fontSize:11}}/>
            <YAxis type="category" dataKey="category" tick={{fontSize:11}} width={82}/>
            <Tooltip formatter={pkr}/>
            <Bar name="Gross profit" dataKey="grossProfit" fill={palette.sales} isAnimationActive={animate}/>
          </BarChart></ResponsiveContainer></div>
        </Panel>
        <Panel title="Sales forecast" subtitle="Linear trend, evaluated on later months held out from training.">
          <Range label="Months to forecast" value={horizon} set={setHorizon} min={1} max={6}/>
          {prediction.ready ? <><div className="biz-forecast">{prediction.future.map(row => <div key={row.month}><span>{row.month}</span><strong>{pkr(row.forecast)}</strong></div>)}</div>
            <p className="sub">MAE {pkr(prediction.mae)} · RMSE {pkr(prediction.rmse)} · {prediction.testMonths} holdout months. {prediction.caution}</p></> : <p className="sub">{prediction.reason}</p>}
        </Panel>
        <Panel title="Buyer groups" subtitle="K-means groups buyers by spending and order frequency.">
          <Range label="Clusters" value={clusters} set={setClusters} min={2} max={5}/>
          <div className="sales-chart short"><ResponsiveContainer width="100%" height="100%"><BarChart data={groupCounts}>
            <XAxis dataKey="group"/><YAxis allowDecimals={false}/><Tooltip/><Bar isAnimationActive={animate} dataKey="buyers" fill={palette.profit}/>
          </BarChart></ResponsiveContainer></div>
          <p className="sub">Inertia {segments.inertia.toFixed(3)}.</p>
        </Panel>
        <Panel title="Price and cost simulator" subtitle="Adjust inputs to test profitability and break-even units.">
          <Range label="Selling price per unit" value={price} set={setPrice} min={100} max={5000} step={50} money/>
          <Range label="Acquisition cost per unit" value={cost} set={setCost} min={0} max={4000} step={50} money/>
          <Range label="Units sold" value={units} set={setUnits} min={1} max={100}/>
          <Range label="Shipping and fixed expenses" value={shipping} set={setShipping} min={0} max={10000} step={100} money/>
          <Range label="Other fees" value={fees} set={setFees} min={0} max={10000} step={100} money/>
        </Panel>
        <Panel title="Scenario results">
          <dl className="sales-breakdown">{[
            ['Sales', pkr(scenario.revenue)], ['Costs', pkr(scenario.expense)], ['Profit / loss', pkr(scenario.profit)],
            ['Profit margin', percent(scenario.margin)], ['Break-even units', scenario.breakEven ?? 'Not achievable']
          ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        </Panel>
      </div>
    </details>
    <div className="sales-export">
      <button className="pill" onClick={() => exportCSV('restyle-' + (isLive ? 'live' : 'simulation') + '-monthly.csv', [
        ['month', 'net_sales_pkr', 'included_delivery_fees_pkr', 'cogs_pkr', 'gross_profit_pkr', 'shipping_pkr', 'other_order_expenses_pkr', 'overhead_pkr', 'recorded_profit_pkr', 'units', 'delivered_orders'],
        ...summary.monthly.map(row => [row.month, row.revenue, row.deliveryRevenue, row.cogs, row.grossProfit, row.shipping, row.expenses, row.overhead, row.profit, row.units, row.orders])
      ])}><Download size={16}/> Export monthly CSV</button>
      <button className="plain" onClick={() => exportCSV('restyle-' + (isLive ? 'live' : 'simulation') + '-products.csv', [
        ['product', 'category', 'units', 'sales_pkr', 'acquisition_cost_pkr', 'gross_profit_pkr', 'gross_margin_pct'],
        ...summary.products.map(row => [row.name, row.category, row.units, row.revenue, row.cost, row.grossProfit, row.grossMargin])
      ])}>Export product CSV <ArrowUpRight size={16}/></button>
    </div>
    </>}
  </section>;
}
