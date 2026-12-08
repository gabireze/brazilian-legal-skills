declare const data: { cpf: string; email: string; age: number };
declare function fbq(name: string, key: string): void;
declare const analytics: { track(event: string, properties: object): void };

console.log(data.cpf);
fbq("init", "synthetic");
analytics.track("synthetic", { age: data.age });
