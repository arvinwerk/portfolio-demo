export type RecruiterProject = {
  client: string;
  title: string;
  stack: readonly string[];
};

export type RecruiterEmployer = {
  name: string;
  period: string;
  role: string;
};

export type RecruiterFacts = {
  name: string;
  role: string;
  residence: string;
  education: string | null;
  bornOn: Date | null;
  interfacesSince: Date;
  currentWork: string;
  skills: readonly string[];
  employers: readonly RecruiterEmployer[];
  projects: readonly RecruiterProject[];
  contact: string;
  github: string;
};
