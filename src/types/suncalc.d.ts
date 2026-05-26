declare module "suncalc" {
  export function getTimes(
    date: Date,
    latitude: number,
    longitude: number,
  ): {
    sunrise: Date;
    sunset: Date;
    [key: string]: Date;
  };
  export function getMoonTimes(
    date: Date,
    latitude: number,
    longitude: number,
  ): {
    rise?: Date;
    set?: Date;
    overhead?: Date;
    underfoot?: Date;
  };
}
