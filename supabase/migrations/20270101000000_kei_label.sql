-- KEI's label reads "Co-Powered By", without "Partner".
update public.sponsors set tier = 'Co-Powered By'
where name = 'KEI Wires & Cables' and tier = 'Co-Powered By Partner';
