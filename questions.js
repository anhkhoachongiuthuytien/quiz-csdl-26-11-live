const employeeQuery = `SELECT emp_name
FROM Employee e
WHERE salary > (
    SELECT AVG(salary)
    FROM Employee
    WHERE dept_id = e.dept_id
);`;

const customerTotals = `SELECT o.customerNumber,
       SUM(d.quantityOrdered * d.priceEach) AS total
FROM orders AS o
JOIN orderdetails AS d USING (orderNumber)
GROUP BY o.customerNumber`;

const questions = [
  {
    id: 1, topic: "Hàm chuỗi & NULL",
    title: "Câu lệnh sau trả về kết quả gì?",
    code: "SELECT CONCAT_WS('-', 'A', NULL, 'B');",
    options: ["A-NULL-B", "NULL", "A-B", "A--B"],
    answer: 2,
    explanation: "CONCAT_WS ghép các giá trị bằng dấu phân cách ở đối số đầu tiên. Hàm bỏ qua NULL sau đối số phân cách, nên chỉ ghép A và B bằng một dấu gạch nối."
  },
  {
    id: 2, topic: "Sắp xếp & giới hạn",
    title: "Truy vấn nào lấy 5 khách hàng có creditLimit cao thứ 6 đến thứ 10?",
    options: [
      "SELECT customerName, creditLimit FROM customers ORDER BY creditLimit DESC LIMIT 5,5;",
      "SELECT customerName, creditLimit FROM customers ORDER BY creditLimit LIMIT 5 OFFSET 5;",
      "SELECT customerName, creditLimit FROM customers ORDER BY creditLimit DESC LIMIT 6,10;",
      "SELECT customerName, creditLimit FROM customers LIMIT 5 OFFSET 5 ORDER BY creditLimit DESC;"
    ],
    answer: 0,
    explanation: "ORDER BY creditLimit DESC đưa hạn mức cao lên trước. LIMIT 5,5 bỏ qua 5 dòng rồi lấy 5 dòng kế tiếp, tương đương LIMIT 5 OFFSET 5. Nếu cần thứ tự ổn định khi bằng điểm, thêm một cột khóa vào ORDER BY."
  },
  {
    id: 3, topic: "Hàm chuỗi & NULL",
    title: "Kết quả của câu lệnh sau là gì?",
    code: "SELECT CONCAT('SQL', NULL, '2025');",
    options: ["SQL NULL 2025", "SQL2025", "Lỗi cú pháp", "NULL"],
    answer: 3,
    explanation: "Trong MySQL, CONCAT trả về NULL nếu có bất kỳ đối số nào là NULL. Hàm CONCAT_WS ở câu 1 có quy tắc khác đối với các đối số đứng sau dấu phân cách."
  },
  {
    id: 4, topic: "Nhóm & tổng hợp",
    title: "Khi sử dụng GROUP BY, các hàm tổng hợp thường bỏ qua giá trị nào khi tính toán, ngoại trừ COUNT(*)?",
    options: ["Giá trị trùng lặp", "Giá trị chuỗi rỗng", "Giá trị NULL", "Giá trị 0"],
    answer: 2,
    explanation: "Các hàm như SUM, AVG và COUNT(cột) bỏ qua NULL khi tính. COUNT(*) đếm số dòng trong nhóm, kể cả dòng có cột mang giá trị NULL."
  },
  {
    id: 5, topic: "Nhóm & tổng hợp",
    title: "Câu lệnh nào sau đây hợp lệ trong MySQL?",
    options: [
      "SELECT dept_id, COUNT(*) AS total FROM employee WHERE total > 5 GROUP BY dept_id;",
      "SELECT COUNT(*) WHERE dept_id > 5;",
      "SELECT dept_id, COUNT(*) AS total FROM employee GROUP BY dept_id HAVING total > 5;",
      "SELECT dept_id FROM employee WHERE COUNT(*) > 5;"
    ],
    answer: 2,
    explanation: "MySQL cho phép dùng bí danh total trong HAVING để lọc các nhóm sau khi đếm. WHERE lọc từng dòng trước GROUP BY, nên ở đó chưa dùng được tổng của nhóm."
  },
  {
    id: 6, topic: "Nhóm & tổng hợp",
    title: "Bảng employee có 5 dòng, trong đó cột salary có 2 giá trị NULL. Câu lệnh sau trả về gì?",
    code: "SELECT COUNT(salary), COUNT(*) FROM employee;",
    options: ["3 | 5", "5 | 5", "3 | 3", "5 | 3"],
    answer: 0,
    explanation: "COUNT(salary) chỉ đếm 3 dòng có lương khác NULL. COUNT(*) đếm cả 5 dòng."
  },
  {
    id: 7, pages: [7, 8], topic: "Nhóm & tổng hợp",
    title: "Truy vấn nào tìm các phòng ban có tổng lương lớn hơn 10000?",
    options: [
      "SELECT dept_id FROM employee HAVING salary > 10000;",
      "SELECT dept_id, SUM(salary) FROM employee GROUP BY dept_id HAVING SUM(salary) > 10000;",
      "SELECT SUM(salary) FROM employee WHERE dept_id > 10000;",
      "SELECT dept_id, SUM(salary) FROM employee WHERE SUM(salary) > 10000 GROUP BY dept_id;"
    ],
    answer: 1,
    explanation: "GROUP BY dept_id tạo một nhóm cho mỗi phòng ban. SUM(salary) cộng lương trong nhóm, rồi HAVING giữ phòng ban có tổng lớn hơn 10000."
  },
  {
    id: 9, topic: "Truy vấn cơ bản",
    title: "Thuộc tính suy diễn (Derived Attribute) trong kết quả truy vấn SQL có đặc điểm nào?",
    options: [
      "Không thể đặt bí danh (Alias)",
      "Chỉ tồn tại tạm thời trong kết quả truy vấn tại thời điểm chạy",
      "Được lưu vật lý trong ổ cứng database",
      "Phải được định nghĩa bằng lệnh ALTER TABLE trước khi dùng"
    ],
    answer: 1,
    explanation: "Trong ngữ cảnh câu hỏi, giá trị suy diễn được tính khi truy vấn chạy, ví dụ quantityOrdered * priceEach AS line_total. Có thể đặt bí danh và dùng kết quả ngay mà không cần thay đổi cấu trúc bảng."
  },
  {
    id: 10, topic: "JOIN",
    title: "Truy vấn nào lấy tất cả khách hàng, kể cả khách chưa có đơn hàng?",
    options: [
      "SELECT * FROM Customers c INNER JOIN Orders o ON c.customer_id = o.customer_id;",
      "SELECT * FROM Orders o LEFT JOIN Customers c ON c.customer_id = o.customer_id;",
      "SELECT * FROM Customers c LEFT JOIN Orders o ON c.customer_id = o.customer_id;",
      "SELECT * FROM Customers GROUP BY Orders;"
    ],
    answer: 2,
    explanation: "LEFT JOIN giữ tất cả dòng của bảng bên trái. Đặt Customers bên trái giúp giữ cả khách chưa có đơn. Với các khách đó, cột lấy từ Orders mang giá trị NULL."
  },
  {
    id: 11, topic: "DDL",
    title: "Trong MySQL, câu lệnh nào đổi kiểu dữ liệu của cột age từ INT sang SMALLINT?",
    options: [
      "ALTER TABLE users MODIFY COLUMN age SMALLINT;",
      "ALTER TABLE users UPDATE COLUMN age SMALLINT;",
      "ALTER TABLE users ALTER COLUMN age SMALLINT;",
      "ALTER TABLE users CHANGE TYPE age SMALLINT;"
    ],
    answer: 0,
    explanation: "MySQL dùng MODIFY COLUMN để thay định nghĩa cột mà giữ nguyên tên. Nếu cột đang có NOT NULL, DEFAULT hoặc thuộc tính khác cần giữ, khai báo lại các thuộc tính đó."
  },
  {
    id: 12, topic: "Truy vấn con",
    title: "Cách phân loại cụ thể nhất đối với truy vấn con dưới đây là gì?",
    code: employeeQuery,
    options: ["Truy vấn con tương quan", "Truy vấn chéo", "Truy vấn con không tương quan", "Truy vấn lồng nhau"],
    answer: 0,
    explanation: "Truy vấn con tham chiếu e.dept_id từ dòng của truy vấn ngoài. Đây là truy vấn con tương quan. «Truy vấn lồng nhau» mô tả cấu trúc chung và ít cụ thể hơn."
  },
  {
    id: 13, topic: "Truy vấn con",
    title: "Truy vấn nào tìm nhân viên có lương lớn hơn lương trung bình của toàn bộ nhân viên?",
    context: "Employee(emp_id, emp_name, dept_id, salary)\nDepartment(dept_id, dept_name)",
    options: [
      "SELECT * FROM Employee WHERE salary > AVG(salary);",
      "SELECT * FROM Employee GROUP BY AVG(salary);",
      "SELECT * FROM Employee WHERE salary > (SELECT AVG(salary) FROM Employee);",
      "SELECT AVG(salary) FROM Employee WHERE salary > Employee;"
    ],
    answer: 2,
    explanation: "Truy vấn con không tương quan trả về một giá trị AVG(salary) của cả bảng. WHERE của truy vấn ngoài dùng giá trị đó để lọc từng nhân viên."
  },
  {
    id: 14, topic: "Truy vấn con",
    title: "Truy vấn nào tìm nhân viên thuộc phòng ban Sales?",
    options: [
      "SELECT * FROM Employee WHERE dept_name = 'Sales';",
      "SELECT * FROM Employee WHERE dept_id = (SELECT dept_id FROM Department WHERE dept_name = 'Sales');",
      "SELECT dept_name FROM Employee;",
      "SELECT * FROM Department WHERE dept_id = Employee;"
    ],
    answer: 1,
    explanation: "Tra dept_id của Sales trong Department rồi lọc Employee theo mã đó. Toán tử = với truy vấn con giả định có tối đa một mã Sales. Nếu có thể trùng tên phòng, dùng IN hoặc JOIN."
  },
  {
    id: 15, topic: "Truy vấn con",
    title: "Về mặt logic, truy vấn con sau được đánh giá như thế nào?",
    code: employeeQuery,
    options: [
      "Subquery được thực hiện lại theo từng dòng của truy vấn ngoài",
      "GROUP BY được thực hiện trước WHERE",
      "Truy vấn ngoài chạy trước hoàn toàn, rồi mới chạy subquery",
      "Subquery chạy một lần duy nhất trước truy vấn ngoài"
    ],
    answer: 0,
    explanation: "Mỗi dòng ngoài đưa dept_id của mình vào điều kiện trong, nên về logic phải xét lương trung bình theo phòng tương ứng. Kế hoạch thực thi có thể tối ưu để tránh tính lặp."
  },
  {
    id: 16, topic: "Nhóm & tổng hợp",
    title: "Vì sao truy vấn sau bị lỗi?",
    code: "SELECT dept_id, COUNT(*) total\nFROM Employee\nGROUP BY dept_id\nWHERE total > 3;",
    options: ["COUNT không dùng với GROUP BY", "WHERE không đứng sau GROUP BY", "COUNT phải nằm trong ORDER BY", "Alias không dùng được trong SELECT"],
    answer: 1,
    explanation: "Cú pháp SELECT đặt WHERE trước GROUP BY. Điều kiện theo số dòng của nhóm cần viết HAVING COUNT(*) > 3. Trong MySQL cũng có thể dùng HAVING total > 3."
  },
  {
    id: 17, topic: "Nhóm & tổng hợp",
    title: "Phát biểu nào đúng về truy vấn sau?",
    code: "SELECT dept_id, AVG(salary) avg_sal\nFROM Employee\nGROUP BY dept_id\nHAVING avg_sal > 5000;",
    options: [
      "Truy vấn lỗi vì HAVING không dùng alias",
      "Truy vấn luôn trả về một dòng",
      "Truy vấn hợp lệ trong MySQL",
      "Truy vấn lỗi vì AVG không dùng với GROUP BY"
    ],
    answer: 2,
    explanation: "MySQL cho phép HAVING tham chiếu bí danh avg_sal. Kết quả có một dòng cho mỗi phòng ban có lương trung bình lớn hơn 5000, có thể gồm nhiều dòng hoặc không có dòng nào."
  },
  {
    id: 18, topic: "Truy vấn cơ bản",
    title: "Điều kiện NOT BETWEEN trong truy vấn sau có ý nghĩa gì?",
    code: "SELECT *\nFROM Products\nWHERE price NOT BETWEEN 100 AND 200;",
    options: ["price = 100 OR = 200", "price >= 100 AND <= 200", "price <> 100 AND <> 200", "price < 100 OR > 200"],
    answer: 3,
    explanation: "BETWEEN bao gồm cả hai đầu mút. Phủ định điều kiện này tương đương price < 100 OR price > 200. Hàng có price là NULL không vượt qua bộ lọc WHERE."
  },
  {
    id: 19, topic: "Truy vấn cơ bản",
    title: "Câu lệnh sau trả về gì?",
    code: "SELECT DISTINCT country\nFROM Customers;",
    options: ["Chỉ lấy một dòng đầu tiên", "Chỉ lấy các quốc gia khác nhau", "Sắp xếp theo country", "Loại bỏ các dòng NULL"],
    answer: 1,
    explanation: "DISTINCT gộp các giá trị country trùng thành một dòng. Nếu có NULL, kết quả có thể chứa một dòng NULL. Thêm ORDER BY nếu cần sắp xếp kết quả."
  },
  {
    id: 20, topic: "Sắp xếp & giới hạn",
    title: "Truy vấn nào lấy 5 sản phẩm có giá cao nhất?",
    context: "Products(product_id, product_name, price, category)\nCustomers(customer_id, customer_name, country)\nOrders(order_id, customer_id, amount)",
    options: [
      "SELECT * FROM Products LIMIT DESC 5;",
      "SELECT * FROM Products ORDER BY price DESC LIMIT 5;",
      "SELECT * FROM Products LIMIT 5 ORDER BY price DESC;",
      "SELECT * FROM Products GROUP BY price DESC LIMIT 5;"
    ],
    answer: 1,
    explanation: "ORDER BY price DESC sắp xếp từ giá cao đến thấp. LIMIT 5 lấy năm dòng đầu. GROUP BY tạo nhóm và không phải thao tác chọn các dòng đứng đầu."
  },
  {
    id: 21, topic: "ClassicModels",
    title: "Có bao nhiêu khách hàng có tổng tiền mua lớn hơn 60000?",
    context: "Dữ liệu mẫu ClassicModels · orders và orderdetails",
    options: ["75", "72", "73", "70"],
    answer: 0,
    explanation: "Cộng quantityOrdered × priceEach cho các dòng hàng của mỗi khách, sau đó đếm nhóm có tổng lớn hơn 60000. Trên bản ClassicModels dùng để đối chiếu, kết quả là 75 khách.",
    solution: `WITH customer_totals AS (
    ${customerTotals}
)
SELECT COUNT(*)
FROM customer_totals
WHERE total > 60000;`
  },
  {
    id: 23, pages: [22], topic: "ClassicModels",
    title: "Khách hàng nào có tỷ lệ nợ 0,365 sau khi làm tròn ba chữ số thập phân?",
    context: "Tỷ lệ nợ = (tổng tiền mua − tổng tiền đã thanh toán) / tổng tiền mua. Xét các khách có tỷ lệ nợ từ 0,3 trở lên.",
    options: ["Salzburg Collectables", "Scandinavian Gift Ideas", "Souveniers And Things Co.", "Gifts4AllAges.com"],
    answer: 1,
    explanation: "Scandinavian Gift Ideas mua 120943,53 và đã thanh toán 76776,44. Tỷ lệ nợ xấp xỉ 0,365. Tính tổng mua và tổng thanh toán riêng trước khi nối để tránh nhân trùng các dòng.",
    solution: `WITH spending AS (
    ${customerTotals}
),
paid AS (
    SELECT customerNumber, SUM(amount) AS amount_paid
    FROM payments
    GROUP BY customerNumber
)
SELECT c.customerName,
       ROUND((s.total - COALESCE(p.amount_paid, 0)) / s.total, 3) AS debt_ratio
FROM spending AS s
JOIN customers AS c USING (customerNumber)
LEFT JOIN paid AS p USING (customerNumber)
WHERE (s.total - COALESCE(p.amount_paid, 0)) / s.total >= 0.3;`
  },
  {
    id: 24, pages: [23], topic: "ClassicModels",
    title: "Tính đến hết ngày 30/04/2005, có bao nhiêu khách hàng đã mua hàng hơn 10 lần?",
    context: "Dữ liệu mẫu ClassicModels · mỗi đơn hàng tính là một lần mua.",
    options: ["16", "93", "23", "2"],
    answer: 3,
    explanation: "Lọc ngày đặt hàng trước 01/05/2005, sau đó đếm các mã đơn theo khách. Có 2 khách có trên 10 đơn. Nếu nối với orderdetails để tính tiền, dùng COUNT(DISTINCT orderNumber) để mỗi đơn chỉ được đếm một lần.",
    solution: `WITH frequency AS (
    SELECT customerNumber, COUNT(*) AS purchases
    FROM orders
    WHERE orderDate < '2005-05-01'
    GROUP BY customerNumber
)
SELECT COUNT(*) FROM frequency WHERE purchases > 10;`
  },
  {
    id: 25, pages: [24], topic: "ClassicModels",
    title: "Có bao nhiêu khách hàng có tổng tiền mua cao hơn mức trung bình của cả hệ thống?",
    context: "Dữ liệu mẫu ClassicModels · lấy trung bình trên tổng tiền của các khách đã mua hàng.",
    options: ["32", "15", "17", "30"],
    answer: 0,
    explanation: "Tính tổng tiền mua của từng khách trước. Trung bình các tổng này là khoảng 98001,945 trên bản dữ liệu đối chiếu. Có 32 khách vượt mức đó.",
    solution: `WITH customer_totals AS (
    ${customerTotals}
)
SELECT COUNT(*)
FROM customer_totals
WHERE total > (SELECT AVG(total) FROM customer_totals);`
  },
  {
    id: 26, pages: [25, 26], topic: "ClassicModels",
    title: "Trong tháng 9/2004 có bao nhiêu khoản thanh toán lớn hơn 1,5 lần mức trung bình của chính tháng đó?",
    context: "Dữ liệu mẫu ClassicModels · bảng payments",
    options: ["3", "5", "6", "4"],
    answer: 3,
    explanation: "Mức trung bình riêng của tháng 9/2004 là khoảng 31763,04. Ngưỡng so sánh xấp xỉ 47644,55. Có 4 khoản thanh toán vượt ngưỡng.",
    solution: `WITH september AS (
    SELECT amount
    FROM payments
    WHERE paymentDate >= '2004-09-01'
      AND paymentDate < '2004-10-01'
)
SELECT COUNT(*)
FROM september
WHERE amount > 1.5 * (SELECT AVG(amount) FROM september);`
  }
];
