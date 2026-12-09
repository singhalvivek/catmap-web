// profile — types for the learner profile / activity dashboard

export type DayActivity = {
  date: string; // YYYY-MM-DD
  mocks: number;
  daily: number; // daily challenges
  practice: number; // PYQ one-by-one practice sessions
  essays: number;
  questions: number; // questions attempted that day (across mocks/daily/practice)
  total: number; // activity count = mocks + daily + practice + essays
};

export type ProfileTotals = {
  mocks: number;
  daily: number;
  practice: number;
  essays: number;
  questions: number;
  activeDays: number;
  streak: number;
};

export type ProfileActivity = {
  days: DayActivity[]; // only days with activity, ascending by date
  totals: ProfileTotals;
};
