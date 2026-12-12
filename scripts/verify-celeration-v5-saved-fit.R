# Verify the quantities displayed by the options v5 page using an EXISTING fit.
# This script contains no brm(), sampling(), update(), or refitting calls.
# Run from the directory containing Claude's celeration_helpers.R and data.
# Optional overrides: BEHAVIORLINGO_DATA, BEHAVIORLINGO_BUNDLE,
# BEHAVIORLINGO_SAVED_FIT, BEHAVIORLINGO_CV_DIR, BEHAVIORLINGO_VERIFY_OUTPUT.

required <- c("tidyverse", "lubridate", "brms", "posterior", "jsonlite")
missing <- required[!vapply(required, requireNamespace, logical(1), quietly = TRUE)]
if (length(missing)) stop("Missing packages: ", paste(missing, collapse = ", "))
if (!file.exists("celeration_helpers.R")) stop("Run this script from your modelling folder, beside celeration_helpers.R.")
source("celeration_helpers.R")

bundle_path <- Sys.getenv("BEHAVIORLINGO_BUNDLE", "behaviorlingo_celeration_display_bundle_v4_log1p_floor0.8_full.json")
fit_path <- Sys.getenv("BEHAVIORLINGO_SAVED_FIT", "outputs/10_daily_celeration_display/log1p_floor0.8/fits/display_model_order_full.rds")
data_path <- Sys.getenv("BEHAVIORLINGO_DATA", "behaviorlingo_attempts_anonymised.csv")
out <- Sys.getenv("BEHAVIORLINGO_VERIFY_OUTPUT", "outputs/13_v5_display_verification")
cv_dir <- Sys.getenv("BEHAVIORLINGO_CV_DIR", "outputs/11_time_scale_and_floor_selection")
for (p in c(bundle_path, fit_path, data_path)) if (!file.exists(p)) stop("Missing file: ", p, ". Set the corresponding environment variable; no refit is needed.")
B <- jsonlite::fromJSON(bundle_path, simplifyVector = FALSE)
if (!identical(B$runLabel, "full") || !identical(B$timeScale$type, "log1p")) stop("Use the final full log1p bundle.")
fit <- readRDS(fit_path)
if (!inherits(fit, "brmsfit")) stop("The saved file is not a brms fit.")
dir.create(out, recursive = TRUE, showWarnings = FALSE)

cap <- if (B$speed$warmup$type == "order") B$speed$warmup$cap else 0L
t <- prepare_timings(data_path, B$timeZone, cap)$timings
t <- apply_speed_floor(t, B$speed$floorSecondsPerItem)
if (nrow(t) != B$sample$timings) stop("Data count differs from the fitted bundle; verify the data and saved fit before comparing.")
day <- make_days(t, B$speed$betaWarmup, B$speed$sigmaWithin, B$timeScale)
if (nrow(day) != B$sample$unitDays) stop("Day count differs from the fitted bundle.")
if (!setequal(as.character(fit$data$unit), as.character(day$unit))) stop("Saved fit and export have different learner-pack units.")

# Check all posterior parameters, including random effects, without fitting.
dx <- posterior::summarise_draws(posterior::as_draws_df(fit), "rhat", "ess_bulk", "ess_tail")
readr::write_csv(as_tibble(dx), file.path(out, "all_parameter_diagnostics.csv"))

units <- day |> group_by(unit, quiz_id) |> filter(n() >= 2) |>
  summarise(start_w = min(weeks), end_w = max(weeks), .groups = "drop")
nd <- bind_rows(units |> mutate(point = "start", time_x = time_f(start_w, B$timeScale)),
                units |> mutate(point = "end", time_x = time_f(end_w, B$timeScale))) |>
  mutate(day_items = 1L, day_correct = 0L, se_within = B$speed$sigmaWithin, day_log_spi = 0)
a <- brms::posterior_linpred(fit, resp = "daycorrect", newdata = nd, re_formula = NULL)
s <- brms::posterior_linpred(fit, resp = "daylogspi", newdata = nd, re_formula = NULL)
i0 <- which(nd$point == "start"); i1 <- which(nd$point == "end")
p0 <- plogis(a[, i0, drop = FALSE]); p1 <- plogis(a[, i1, drop = FALSE])
s0 <- B$speed$floorSecondsPerItem + exp(s[, i0, drop = FALSE])
s1 <- B$speed$floorSecondsPerItem + exp(s[, i1, drop = FALSE])
weeks <- units$end_w - units$start_w
full <- list(
  correct_start = 60 * p0 / s0, correct_end = 60 * p1 / s1,
  error_start = 60 * (1 - p0) / s0, error_end = 60 * (1 - p1) / s1,
  accuracy_start = p0, accuracy_end = p1,
  correct_change = exp(sweep(log((p1 / s1) / (p0 / s0)), 2, weeks, "/")),
  error_change = exp(sweep(log(((1 - p1) / s1) / ((1 - p0) / s0)), 2, weeks, "/"))
)
q <- function(v) unname(quantile(v, c(.025, .5, .975), na.rm = TRUE))
full_table <- purrr::imap_dfr(full, function(m, metric) {
  purrr::map_dfr(seq_len(ncol(m)), function(j) {
    v <- q(m[, j]); tibble(unit = as.character(units$unit[j]), metric = metric,
      full_lo = v[1], full_mid = v[2], full_hi = v[3])
  })
})

# Same conditional grid update used by the site, with higher sampling precision.
set.seed(3102026)
site_table <- day |> group_by(unit, quiz_id) |> filter(n() >= 2) |>
  group_modify(function(df, key) {
    gp <- joint_grid_posterior(df, B, as.character(key$quiz_id), rep(1, nrow(df)))
    z <- sample_joint(gp, 20000L)
    at <- function(x) {
      p <- plogis(z$A[, 1] + z$A[, 2] * x)
      s <- B$speed$floorSecondsPerItem + exp(z$S[, 1] + z$S[, 2] * x)
      list(p = p, c = 60 * p / s, e = 60 * (1 - p) / s)
    }
    v0 <- at(time_f(min(df$weeks), B$timeScale)); v1 <- at(time_f(max(df$weeks), B$timeScale))
    dt <- max(df$weeks) - min(df$weeks)
    values <- list(correct_start = v0$c, correct_end = v1$c, error_start = v0$e, error_end = v1$e,
      accuracy_start = v0$p, accuracy_end = v1$p,
      correct_change = (v1$c / v0$c)^(1 / dt), error_change = (v1$e / v0$e)^(1 / dt))
    imap_dfr(values, function(v, metric) {
      qi <- q(v); tibble(metric = metric, site_lo = qi[1], site_mid = qi[2], site_hi = qi[3], edge_mass = gp$edge_mass)
    })
  }) |> ungroup() |> mutate(unit = as.character(unit))
comparison <- left_join(site_table, full_table, by = c("unit", "metric")) |>
  mutate(relative_median_difference = site_mid / full_mid - 1,
         interval_width_ratio = (site_hi - site_lo) / (full_hi - full_lo))
summary <- comparison |> group_by(metric) |>
  summarise(units = n(), median_relative_difference = median(relative_median_difference),
    within_5pct = mean(abs(relative_median_difference) <= .05),
    within_10pct = mean(abs(relative_median_difference) <= .10),
    median_interval_width_ratio = median(interval_width_ratio, na.rm = TRUE),
    max_grid_edge_mass = max(edge_mass), .groups = "drop")
write_csv(comparison, file.path(out, "display_vs_full_by_unit.csv"))
write_csv(summary, file.path(out, "display_vs_full_summary.csv"))
print(summary, n = Inf, width = Inf)

# Exploratory paired score differences clustered by learner. Existing score rows
# use a composite sum of accuracy/speed marginal log scores, not a joint score.
# This does NOT repair the original whole-data floor choice or prove calibration.
needed <- c("one_step_scores_full.csv", "fit_status_full.csv", "learner_folds.csv", "pit_summary_full.csv")
absent <- needed[!file.exists(file.path(cv_dir, needed))]
if (length(absent)) {
  message("Display comparison finished. Held-out checks skipped; missing: ", paste(absent, collapse = ", "))
} else {
  scores <- read_csv(file.path(cv_dir, needed[1]), show_col_types = FALSE)
  status <- read_csv(file.path(cv_dir, needed[2]), show_col_types = FALSE)
  folds <- read_csv(file.path(cv_dir, needed[3]), show_col_types = FALSE)
  pit <- read_csv(file.path(cv_dir, needed[4]), show_col_types = FALSE)
  good <- status |> group_by(candidate) |>
    summarise(ok = all(converged & max_rhat <= 1.01 & divergences == 0), .groups = "drop") |>
    filter(ok) |> pull(candidate)
  scores <- scores |> filter(candidate %in% good) |>
    mutate(learner_id = sub("::.*$", "", unit), composite_lpd = lpd_accuracy + lpd_speed)
  if (nrow(scores) && !anyDuplicated(folds$learner_id)) {
    fold_check <- left_join(scores, folds |> rename(expected_fold = fold), by = "learner_id")
    if (any(is.na(fold_check$expected_fold)) || any(fold_check$fold != fold_check$expected_fold)) stop("Score learner-fold assignments disagree.")
    rank <- scores |> group_by(candidate) |> summarise(total = sum(composite_lpd), .groups = "drop") |> arrange(desc(total))
    best <- rank$candidate[1]
    paired <- scores |> select(learner_id, fold, unit, history_days, candidate, composite_lpd) |>
      pivot_wider(names_from = candidate, values_from = composite_lpd)
    clustered <- map_dfr(setdiff(rank$candidate, best), function(candidate) {
      v <- paired |> transmute(learner_id, d = .data[[candidate]] - .data[[best]])
      if (any(!is.finite(v$d))) stop("Candidates do not share finite paired prediction rows.")
      v <- v |> group_by(learner_id) |> summarise(d = sum(d), .groups = "drop")
      tibble(candidate = candidate, compared_with = best, learners = nrow(v),
        difference = sum(v$d), learner_cluster_se = sqrt(nrow(v)) * sd(v$d))
    })
    write_csv(clustered, file.path(out, "composite_score_differences_by_learner.csv"))
    write_csv(pit, file.path(out, "provided_pit_summary.csv"))
    print(clustered, n = Inf)
  } else message("No fully converged candidates available, or duplicated learner-fold assignments; inspect the source outputs.")
}
message("Done. No model fitting or database access occurred. Outputs: ", normalizePath(out))
