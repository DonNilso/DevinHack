import { FORECAST_DAYS } from "./cash-model";

export function cashChartLayout(
  min: number,
  max: number,
  mobileWidth?: number,
) {
  const mobile = mobileWidth !== undefined;
  const height = mobile ? 180 : 220;
  const tickStep = mobile ? 20 : 10;
  const gridValues: number[] = [];

  for (let v = Math.ceil(min / tickStep) * tickStep; v <= max; v += tickStep) {
    gridValues.push(v === 0 ? 0 : v);
  }
  return {
    width: mobileWidth ?? 640,
    height,
    labelSize: mobile ? 12 : 10,
    dateY: height - (mobile ? 4 : 2),
    gridValues,
    dateDays: mobile ? [0, 45, FORECAST_DAYS] : [0, 30, 60, FORECAST_DAYS],
  };
}
