/** Grower-facing copy for the Timeline quick filter pills. Pinned by tests. */
export const TIMELINE_QUICK_FILTER_GROUP_LABEL = "Filter diary logs";

export const TIMELINE_QUICK_FILTER_LABELS = {
  all: "All",
  photo: "Photos",
  waterfeed: "Water/Feed",
  issue: "Issues",
} as const;

export const TIMELINE_QUICK_FILTER_EMPTY_TITLE = "No matching logs yet";
export const TIMELINE_QUICK_FILTER_CLEAR_LABEL = "Clear filter";
export const TIMELINE_QUICK_FILTER_EMPTY_DESC = "Nothing in this diary matches these filters.";
export const TIMELINE_QUICK_FILTER_EMPTY_LOADED_DESC =
  "Nothing in the logs loaded so far matches these filters.";

export const TIMELINE_QUICK_FILTER_OLDER_LOADABLE =
  "Older logs aren't loaded yet, so they aren't checked here.";
export const TIMELINE_QUICK_FILTER_OLDER_UNKNOWN =
  "Verdant couldn't confirm whether older logs exist. Only loaded logs are checked here.";
export const TIMELINE_QUICK_FILTER_LOAD_OLDER_LABEL = "Load older logs";
export const TIMELINE_QUICK_FILTER_LOADING_OLDER_LABEL = "Loading older logs…";
export const TIMELINE_QUICK_FILTER_LOAD_OLDER_ERROR =
  "Older logs could not be loaded. The logs shown are unchanged.";

export const TIMELINE_QUICK_FILTER_OTHER_FILTERS =
  "Your other filters further down this page also apply.";

/** Shown in place of "No matches" when the matching logs have no detailed diary card. */
export const TIMELINE_QUICK_FILTER_LISTED_ABOVE =
  "The matching logs are listed at the top of this page, under the filter pills.";
