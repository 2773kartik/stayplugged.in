// Azure allows 30 a minute and 100 an hour. Raise these together if Microsoft raises that.
export const ALL = { minute: 28, hour: 95 };
// Issues leave room in both, so people can still sign up while one is being sent.
export const KINDS = {
  confirmation: { minute: 25, hour: 60 },
  test: { minute: 28, hour: 10 },
  issue: { minute: 20, hour: 70 },
};
export const ISSUE_EMAILS_PER_HOUR = KINDS.issue.hour;
