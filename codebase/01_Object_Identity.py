a = [1, 2, 3] # python creates a list object and binds the name 'a' to it
b = a # no new list is created, both 'a' and 'b' refer to the same list object
c = a[:] # slicing creates a new, shallow copy of the list, 'c' refers to this separete object

b.append(4) # the original list is modified. since 'a' and 'b' refer to the same object, both reflect the change
c.append(5) # only the second list is modified. the original list remains unchanged.

print(a)
print(b)
print(c)

# "is" operator tells us if they are the exact same object
print(a is b)
print(a is c)

# "==" operator tells us if the objects have equal values
