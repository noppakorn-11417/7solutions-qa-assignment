class Solution:
    def twoSum(self, nums: list[int], target: int) -> list[int]:
        bookIndex = {x: i for i, x in enumerate(nums)}
        for i, x in enumerate(nums):
            need = target - x
            if need in bookIndex and bookIndex[need] != i:
                return [i, bookIndex[need]]
