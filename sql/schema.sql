create table if not exists prices (
    day date not null,
    hour smallint not null check (hour between 1 and 24),
    price numeric(10, 2) not null,
    primary key (day, hour)
);

create table if not exists backtest (
    day date primary key,
    same_hours numeric(14, 2) not null,
    yesterday_plan numeric(14, 2) not null,
    hindsight_best numeric(14, 2) not null
);

-- What the Power BI report reads.
create or replace view monthly_revenue as
select date_trunc('month', day)::date as month,
       sum(same_hours) as same_hours,
       sum(yesterday_plan) as yesterday_plan,
       sum(hindsight_best) as hindsight_best,
       round(sum(yesterday_plan) / nullif(sum(hindsight_best), 0), 3) as share_of_best
from backtest
group by 1;

create or replace view price_by_hour as
select extract(year from day)::int as year,
       extract(month from day)::int as month,
       hour,
       round(avg(price), 2) as average_price,
       min(price) as lowest_price,
       max(price) as highest_price,
       count(*) filter (where price < 0) as hours_below_zero
from prices
group by 1, 2, 3;

-- The days that made the most money, which is where a year's result comes from.
create or replace view best_days as
select day, hindsight_best, yesterday_plan,
       rank() over (partition by extract(year from day) order by hindsight_best desc) as rank_in_year
from backtest;
