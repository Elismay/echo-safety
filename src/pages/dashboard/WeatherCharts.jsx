import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const WeatherCharts = ({ type, data, shouldReduceMotion }) => (
  <ResponsiveContainer width="100%" height="100%">
    {type === 'temperature' ? (
      <AreaChart data={data}>
        <defs>
          <linearGradient
            id="temperatureFill"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop offset="5%" stopColor="#a9c5d8" stopOpacity={0.5} />
            <stop offset="95%" stopColor="#a9c5d8" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="rgba(169,197,216,.16)" vertical={false} />
        <XAxis
          dataKey="time"
          stroke="#c1d0da"
          tick={{ fontSize: 11 }}
          interval={3}
        />
        <YAxis stroke="#c1d0da" tick={{ fontSize: 11 }} />
        <Tooltip />
        <Area
          type="monotone"
          dataKey="temperature"
          stroke="#dce8ef"
          fill="url(#temperatureFill)"
          isAnimationActive={!shouldReduceMotion}
          animationBegin={0}
          animationDuration={700}
        />
      </AreaChart>
    ) : (
      <LineChart data={data}>
        <CartesianGrid stroke="rgba(169,197,216,.16)" vertical={false} />
        <XAxis
          dataKey="time"
          stroke="#c1d0da"
          tick={{ fontSize: 11 }}
          interval={3}
        />
        <YAxis
          stroke="#c1d0da"
          tick={{ fontSize: 11 }}
          domain={[0, 100]}
        />
        <Tooltip />
        <Line
          type="monotone"
          dataKey="precipitation"
          stroke="#7dd3fc"
          strokeWidth={2}
          dot={false}
          isAnimationActive={!shouldReduceMotion}
          animationBegin={0}
          animationDuration={700}
        />
      </LineChart>
    )}
  </ResponsiveContainer>
);

export default WeatherCharts;
