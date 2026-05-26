export interface WeatherHour {
  time: string;
  pressureMsl: number;
  temperatureC: number;
  windSpeedKmh: number;
  cloudCover: number;
}

export interface WeatherForecast {
  hourly: WeatherHour[];
  latitude: number;
  longitude: number;
}

const CACHE_PREFIX = "fishbc-weather-";

export async function fetchWeather(
  lat: number,
  lng: number,
): Promise<WeatherForecast> {
  const cacheKey = `${CACHE_PREFIX}${lat.toFixed(2)}-${lng.toFixed(2)}`;
  if (typeof sessionStorage !== "undefined") {
    const cached = sessionStorage.getItem(cacheKey);
    if (cached) {
      const { data, at } = JSON.parse(cached) as { data: WeatherForecast; at: number };
      if (Date.now() - at < 30 * 60 * 1000) return data;
    }
  }

  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    hourly:
      "pressure_msl,temperature_2m,windspeed_10m,cloudcover",
    forecast_days: "8",
    timezone: "auto",
  });

  const res = await fetch(
    `https://api.open-meteo.com/v1/forecast?${params}`,
  );
  if (!res.ok) throw new Error("Weather fetch failed");

  const json = await res.json();
  const h = json.hourly;
  const hourly: WeatherHour[] = h.time.map((t: string, i: number) => ({
    time: t,
    pressureMsl: h.pressure_msl[i],
    temperatureC: h.temperature_2m[i],
    windSpeedKmh: h.windspeed_10m[i],
    cloudCover: h.cloudcover[i],
  }));

  const forecast: WeatherForecast = {
    hourly,
    latitude: lat,
    longitude: lng,
  };

  if (typeof sessionStorage !== "undefined") {
    sessionStorage.setItem(
      cacheKey,
      JSON.stringify({ data: forecast, at: Date.now() }),
    );
  }

  return forecast;
}
