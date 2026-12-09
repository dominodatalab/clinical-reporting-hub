import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import Highcharts from 'highcharts';
import HighchartsMore from 'highcharts/highcharts-more';

dayjs.extend(relativeTime);
HighchartsMore(Highcharts);

/**
 * Sets the default options for Highcharts, including colors and font family.
 */
Highcharts.setOptions({
  colors: ['#543FDE', '#0070CC', '#28A464', '#CCB718', '#FF6543', '#E835A7', '#2EDCC4', '#A9734C'],
  chart: { style: { fontFamily: 'Inter, Lato, Helvetica Neue, Arial, sans-serif' } },
});
