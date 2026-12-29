-- Anomalies in the flat spreadsheet (staging.flat_sales).
-- Run these ONE BLOCK AT A TIME in the Neon SQL Editor, on your DEV branch.
-- Before you run each block, write down what you expect to see.
-- The dev branch is for experiments: to undo them, reset the dev branch from its parent in Neon.

-- ============================================================
-- 0. Look at the data. Every line repeats the customer and the product.
-- ============================================================
SELECT * FROM staging.flat_sales ORDER BY line_id LIMIT 10;

-- ============================================================
-- 1. UPDATE anomaly: one fact, stored many times, can disagree with itself.
-- ============================================================

-- 1a. Customers that already have more than one city. (Predict how many. Why do they?)
SELECT customer_email,
       array_agg(DISTINCT customer_city ORDER BY customer_city) AS cities,
       count(*) AS lines
FROM staging.flat_sales
GROUP BY customer_email
HAVING count(DISTINCT customer_city) > 1;

-- 1b. The same product under two names, and the same product at several prices.
SELECT category, array_agg(DISTINCT product_name ORDER BY product_name) AS names
FROM staging.flat_sales
WHERE product_name LIKE 'Cooking Oil%'
GROUP BY category;

SELECT product_name, min(unit_price) AS lowest, max(unit_price) AS highest
FROM staging.flat_sales
WHERE product_name NOT LIKE '% + %'
GROUP BY product_name
HAVING min(unit_price) <> max(unit_price);

-- 1c. A customer moves. "Update their city" touches only the row you pick.
UPDATE staging.flat_sales
SET customer_city = 'Islamabad'
WHERE line_id = (SELECT min(line_id) FROM staging.flat_sales WHERE customer_email = 'hina@rwpgrocers.example');

-- Run 1a again. What changed? Rawalpindi Grocers now lives in two cities.

-- ============================================================
-- 2. INSERT anomaly: you cannot store a fact until something else exists.
-- ============================================================

-- 2a. A new customer signs up but has not ordered yet. This fails. Read the error.
INSERT INTO staging.flat_sales (customer_name, customer_email, customer_city)
VALUES ('Skardu Dry Fruits', 'ayesha@skardufruits.example', 'Skardu');

-- 2b. A new product is added to the catalogue, but nobody bought it yet. There is no table for it.
-- The only way in is a fake sale, and a fake sale changes the revenue.
SELECT count(*) AS lines, sum(unit_price * quantity) AS revenue FROM staging.flat_sales;

-- ============================================================
-- 3. DELETE anomaly: removing one fact removes another.
-- ============================================================

-- 3a. Gwadar Fish Co has exactly one line.
SELECT * FROM staging.flat_sales WHERE customer_email = 'faisal@gwadarfish.example';

-- 3b. The clerk deletes that cancelled order.
DELETE FROM staging.flat_sales WHERE order_ref = 'ORD-2025-9001';

-- 3c. Where is the customer now? (Predict: 0 rows.) Their name, email and city are gone with the order.
SELECT count(*) AS lines_left FROM staging.flat_sales WHERE customer_email = 'faisal@gwadarfish.example';

-- ============================================================
-- 4. FIRST NORMAL FORM: one value per cell. These cells hold two products.
-- ============================================================
SELECT order_ref, product_name, unit_price, quantity
FROM staging.flat_sales
WHERE product_name LIKE '% + %'
ORDER BY order_ref;
-- Which price belongs to which product? Which quantity? The sheet does not say.
